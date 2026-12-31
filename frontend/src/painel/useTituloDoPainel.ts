import { useEu } from '../gestao/sessao'
import { useTitulo } from '../util/titulo'
import { useAvisos } from './avisos/contexto'
import { numeroCurto } from './avisos/textos'

/** "(2) Pedidos | Ateliê Pétala". O número é o do sino. */
export function useTituloDoPainel(tela: string) {
  const { naoVistos } = useAvisos()
  const { data: eu } = useEu()
  const numero = naoVistos ? `(${numeroCurto(naoVistos)}) ` : ''
  useTitulo(numero + tela, eu?.loja?.nome ?? 'Painel do horto')
}
