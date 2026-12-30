import { useEffect, useState } from 'react'
import type { Modelo } from '../../api/tipos'
import { REGISTRO } from '../estilos/registro'
import type { DefinicaoDoEstilo } from './contrato'
import { EstiloNeutro } from './EstiloNeutro'

type Carregado = DefinicaoDoEstilo | null
const pedidos = new Map<Modelo, Promise<Carregado>>()
const prontos = new Map<Modelo, DefinicaoDoEstilo>()

/** Nulo quando a página já está recarregando para buscar a versão nova (config/recarregar). */
export function carregarEstilo(modelo: Modelo): Promise<Carregado> {
  const pedido =
    pedidos.get(modelo) ??
    REGISTRO[modelo]()
      .then((modulo) => (modulo as typeof modulo | undefined)?.default ?? null)
      .catch(() => EstiloNeutro)
      .then((estilo) => {
        if (estilo) prontos.set(modelo, estilo)
        return estilo
      })
  pedidos.set(modelo, pedido)
  return pedido
}

/** O estilo da loja, ou nulo enquanto carrega. */
export function useEstilo(modelo: Modelo | undefined): Carregado {
  const [, redesenhar] = useState(0)
  useEffect(() => {
    if (!modelo || prontos.has(modelo)) return
    let vale = true
    void carregarEstilo(modelo).then(() => {
      if (vale) redesenhar((vezes) => vezes + 1)
    })
    return () => {
      vale = false
    }
  }, [modelo])
  return modelo ? (prontos.get(modelo) ?? null) : null
}
