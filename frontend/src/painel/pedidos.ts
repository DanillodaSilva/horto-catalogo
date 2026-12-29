import type { InfiniteData } from '@tanstack/react-query'
import type { PedidosPainel, StatusPedido } from '../api/tipos'

/** Troca o status do pedido em todas as páginas e acerta os números do período. */
export function comStatus(
  dados: InfiniteData<PedidosPainel> | undefined,
  numero: number,
  status: StatusPedido,
) {
  const pedido = dados?.pages.flatMap((pagina) => pagina.pedidos).find((p) => p.numero === numero)
  if (!dados || !pedido || pedido.status === status) return dados
  const diferenca = Number(status === 'VENDIDO') - Number(pedido.status === 'VENDIDO')
  return {
    ...dados,
    pages: dados.pages.map(({ resumo, pedidos, ...resto }) => ({
      ...resto,
      resumo: {
        ...resumo,
        vendidos: resumo.vendidos + diferenca,
        valorVendidoCentavos: resumo.valorVendidoCentavos + diferenca * pedido.totalCentavos,
      },
      pedidos: pedidos.map((um) => (um.numero === numero ? { ...um, status } : um)),
    })),
  }
}
