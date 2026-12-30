import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { PedidoNovo } from '../api/tipos'

/** O pedido de "Ver pedido". Vai no estado da navegação: se a pessoa desistir de sair, some junto. */
export interface Procurado {
  id: number
  numero: number
  data: string
  /** Quando a pessoa pediu. Lista mais velha que isto ainda não prova que ele não está lá. */
  em: number
}

export function procurar({ id, numero, data }: PedidoNovo): { procurado: Procurado } {
  return { procurado: { id, numero, data, em: Date.now() } }
}

export function useProcurado() {
  const { pathname, state } = useLocation()
  const navegar = useNavigate()
  const procurado = (state as { procurado?: Procurado } | null)?.procurado ?? null
  const esquecer = useCallback(() => navegar(pathname, { replace: true, state: null }), [navegar, pathname])
  return { procurado, esquecer }
}
