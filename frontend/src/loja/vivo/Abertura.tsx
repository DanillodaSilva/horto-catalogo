import { useEffect, useState } from 'react'
import { gravar, ler } from '../../util/armazenamento'
import type { DefinicaoDoEstilo } from '../comum/contrato'
import { useMovimento } from './modoLeve'

const CHAVE = 'abertura:v1'
const MAXIMO_MS = 2000
const LEVE_MS = 300

/**
 * Uma vez por aba, por cima da página já pronta. Não recebe toque: o primeiro toque ou tecla
 * tira a camada e ainda vale na página. `pronta`: tema, letra e capa chegaram.
 */
export function Abertura({
  nome,
  definicao,
  pronta = true,
}: {
  nome: string
  definicao: DefinicaoDoEstilo['abertura']
  pronta?: boolean
}) {
  const movimento = useMovimento()
  const [acabou, setAcabou] = useState(() => ler('aba', CHAVE) !== null || movimento === 'parado')
  const mostrar = !acabou && movimento !== 'parado' && definicao !== null
  const leve = movimento === 'leve'
  const duracaoMs = leve ? LEVE_MS : Math.min(definicao?.duracaoMs ?? 0, MAXIMO_MS)

  // Quem abriu a loja parada já a viu: ligar as animações depois não traz a abertura.
  useEffect(() => {
    gravar('aba', CHAVE, '1')
  }, [])

  useEffect(() => {
    if (!mostrar) return
    const encerrar = () => setAcabou(true)
    window.addEventListener('pointerdown', encerrar, { capture: true, passive: true })
    window.addEventListener('keydown', encerrar, { capture: true })
    return () => {
      window.removeEventListener('pointerdown', encerrar, { capture: true })
      window.removeEventListener('keydown', encerrar, { capture: true })
    }
  }, [mostrar])

  useEffect(() => {
    if (!mostrar || !pronta) return
    const espera = setTimeout(() => setAcabou(true), duracaoMs)
    return () => clearTimeout(espera)
  }, [mostrar, pronta, duracaoMs])

  if (!mostrar) return null
  const { Desenho } = definicao
  return (
    <div className="abertura" aria-hidden="true" data-pronta={pronta} data-leve={leve || undefined}>
      {!leve && <Desenho nome={nome} />}
    </div>
  )
}
