import { createContext, useContext } from 'react'
import type { PedidoNovo } from '../../api/tipos'

interface AvisosDoPainel {
  naoVistos: number
  /** A pessoa viu o cartão. Sai em lote. */
  marcarVisto: (id: number) => void
  /** Vai até o cartão e destaca. */
  verPedido: (pedido: PedidoNovo) => void
}

/** Fora do painel aberto (entrar, trocar senha), nada acontece. */
export const ContextoDosAvisos = createContext<AvisosDoPainel>({
  naoVistos: 0,
  marcarVisto: () => undefined,
  verPedido: () => undefined,
})

export function useAvisos() {
  return useContext(ContextoDosAvisos)
}
