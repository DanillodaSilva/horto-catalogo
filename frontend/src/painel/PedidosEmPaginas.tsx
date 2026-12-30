import { useInfiniteQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { listarPedidos } from '../api/painel'
import type { PedidosPainel, Periodo } from '../api/tipos'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { Esqueleto } from '../componentes/Carregando'
import { Dados } from '../gestao/Dados'
import { CartaoDoPedido } from './CartaoDoPedido'

export function PedidosCarregando() {
  return (
    <div className="grid gap-3.5">
      <Esqueleto className="h-[132px] rounded-[24px]" />
      <Esqueleto className="h-[132px] rounded-[24px]" />
      <Esqueleto className="h-[132px] rounded-[24px]" />
    </div>
  )
}

/** Do mais novo para o mais antigo, 30 por vez. */
export function PedidosEmPaginas({
  chave,
  filtro,
  cabeca,
  vazio,
}: {
  chave: readonly string[]
  filtro: { periodo: Periodo; assinatura?: boolean }
  cabeca?: (ultima: PedidosPainel) => ReactNode
  vazio: (ultima: PedidosPainel) => ReactNode
}) {
  const consulta = useInfiniteQuery({
    queryKey: chave,
    queryFn: ({ pageParam }) => listarPedidos({ ...filtro, antesDe: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: ({ temMais, pedidos }) => (temMais ? pedidos.at(-1)?.numero : undefined),
  })
  const { data, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = consulta
  const falhouMais = consulta.isFetchNextPageError
  return (
    <Dados
      consulta={{ data, isError: isError && !falhouMais, refetch }}
      esqueleto={<PedidosCarregando />}
    >
      {({ pages }) => {
        const ultima = pages.at(-1)
        const pedidos = pages.flatMap((pagina) => pagina.pedidos)
        return (
          <>
            {ultima && cabeca?.(ultima)}
            {pedidos.length ? (
              <div className="g-pedidos">
                {pedidos.map((pedido) => (
                  <CartaoDoPedido key={pedido.numero} pedido={pedido} comRecebido />
                ))}
              </div>
            ) : (
              ultima && vazio(ultima)
            )}
            {hasNextPage && (
              <div className="mt-6 grid justify-items-center gap-3">
                {falhouMais && (
                  <Aviso tom="erro">
                    Não deu para carregar. Confira sua internet e tente de novo.
                  </Aviso>
                )}
                <Botao
                  variante="contorno"
                  ocupado={isFetchingNextPage}
                  textoOcupado="Carregando"
                  onClick={() => void fetchNextPage()}
                >
                  Ver mais pedidos
                </Botao>
              </div>
            )}
          </>
        )
      }}
    </Dados>
  )
}
