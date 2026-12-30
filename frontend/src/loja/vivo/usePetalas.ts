import { type RefObject, useCallback, useEffect, useRef } from 'react'
import type { FormaDaPetala } from '../comum/contrato'
import { useMovimento } from './modoLeve'
import { criarPetalas } from './petalas'

interface Config {
  /** "#claro/#escuro" ou uma cor só. Manter a mesma lista entre renderizações. */
  cores: readonly string[]
  forma: FormaDaPetala
  /** Chuva contínua, só com a primeira tela à vista. */
  fundo: boolean
  /** Cena de compra: cai uma leva só, com teto menor. */
  cena?: boolean
}

/** Só no movimento completo. No leve e no parado, `chuva` não faz nada. */
export function usePetalas(
  canvas: RefObject<HTMLCanvasElement | null>,
  { cores, forma, fundo, cena = false }: Config,
): { chuva(x: number, y: number, quantidade: number): void } {
  const petalas = useRef<ReturnType<typeof criarPetalas>>(null)
  const comPetalas = useMovimento() === 'cheio'

  useEffect(() => {
    if (!canvas.current || !comPetalas) return
    const novas = criarPetalas(canvas.current, { cores, forma, cena })
    petalas.current = novas
    return () => {
      novas?.parar()
      petalas.current = null
    }
  }, [canvas, cores, forma, cena, comPetalas])

  useEffect(() => {
    petalas.current?.choverFundo(fundo)
  }, [fundo, cores, forma, cena, comPetalas])

  const chuva = useCallback((x: number, y: number, quantidade: number) => {
    petalas.current?.chuva(x, y, quantidade)
  }, [])
  return { chuva }
}
