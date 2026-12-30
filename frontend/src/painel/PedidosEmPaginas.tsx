import { useInfiniteQuery } from '@tanstack/react-query'
import { type ReactNode, useEffect, useEffectEvent } from 'react'
import { listarPedidos } from '../api/painel'
import type { PedidosPainel, Periodo } from '../api/tipos'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { Esqueleto } from '../componentes/Carregando'
import { Dados } from '../gestao/Dados'
import { ListaDePedidos } from './ListaDePedidos'
import type { Procurado } from './procurado'

export function PedidosCarregando() {
  return (
    <div className="grid gap-3.5">
      <Esqueleto className="h-[132px] rounded-[24px]" />
      <Esqueleto className="h-[132px] rounded-[24px]" />
      <Esqueleto className="h-[132px] rounded-[24px]" />
    </div>
  )
}

/** Para a busca de um pedido não descer sem fim. */
const PAGINAS_PARA_PROCURAR = 20

/** Do mais novo para o mais antigo, 30 por vez. */
export function PedidosEmPaginas({
  chave,
  filtro,
  cabeca,
  vazio,
  procurado = null,
  aoDestacar,
  aoFaltar,
}: {
  chave: readonly string[]
  filtro: { periodo: Periodo; assinatura?: boolean }
  cabeca?: (ultima: PedidosPainel) => ReactNode
  vazio: (ultima: PedidosPainel) => ReactNode
  procurado?: Procurado | null
  aoDestacar?: () => void
  /** O pedido procurado não está nesta lista. */
  aoFaltar?: () => void
}) {
  const consulta = useInfiniteQuery({
    queryKey: chave,
    queryFn: ({ pageParam }) => listarPedidos({ ...filtro, antesDe: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: ({ temMais, pedidos }) => (temMais ? pedidos.at(-1)?.numero : undefined),
  })
  const { data, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = consulta
  const falhouMais = consulta.isFetchNextPageError

  const { dataUpdatedAt, isFetching } = consulta
  const faltou = useEffectEvent(() => aoFaltar?.())
  useEffect(() => {
    // Com erro, espera: a tela já mostra o que houve.
    if (!procurado || !data || isFetching || isError) return
    const pedidos = data.pages.flatMap((pagina) => pagina.pedidos)
    if (pedidos.some(({ id }) => id === procurado.id)) return
    const ainda = (pedidos.at(-1)?.numero ?? 0) > procurado.numero
    if (dataUpdatedAt < procurado.em) void refetch()
    else if (ainda && hasNextPage && data.pages.length < PAGINAS_PARA_PROCURAR) void fetchNextPage()
    else faltou()
  }, [procurado, data, dataUpdatedAt, isFetching, isError, hasNextPage, refetch, fetchNextPage])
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
            <ListaDePedidos
              pedidos={pedidos}
              comRecebido
              procuradoId={procurado?.id}
              aoDestacar={aoDestacar}
              vazio={ultima && vazio(ultima)}
            />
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
