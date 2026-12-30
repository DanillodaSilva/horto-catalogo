import { type InfiniteData, type QueryClient, useQueryClient } from '@tanstack/react-query'
import { chaves } from '../api/chaves'
import { mudarStatusDoPedido } from '../api/painel'
import type { AgendaPainel, PedidoPainel, PedidosPainel, StatusPedido } from '../api/tipos'
import { nomeDaAssinatura } from '../util/clube'
import { diaDoInstante, diaEMes } from '../util/datas'
import { juntar } from '../util/texto'
import { aplicarVistos } from './avisos/vistos'
import { useMudancaNaHora } from './consultas'

/** `em`: quando o status mudou. É por ele que a venda entra no total do mês. */
interface Situacao {
  status: StatusPedido
  em: string
}

type NoCache = InfiniteData<PedidosPainel> | PedidosPainel | AgendaPainel | undefined

/** Troca o status do pedido em todas as páginas e acerta os números do período. */
export function comStatus(paginas: PedidosPainel[], numero: number, { status, em }: Situacao) {
  const pedido = paginas.flatMap(({ pedidos }) => pedidos).find((um) => um.numero === numero)
  if (!pedido || pedido.status === status) return paginas
  const diferenca = Number(status === 'VENDIDO') - Number(pedido.status === 'VENDIDO')
  return paginas.map(({ resumo, pedidos, ...resto }) => ({
    ...resto,
    resumo: {
      ...resumo,
      vendidos: resumo.vendidos + diferenca,
      valorVendidoCentavos: resumo.valorVendidoCentavos + diferenca * pedido.totalCentavos,
    },
    pedidos: pedidos.map((um) => (um.numero === numero ? { ...um, status, statusEm: em } : um)),
  }))
}

/** O mês, os que esperam e o dia da entrega. O servidor confirma logo depois. */
export function agendaComStatus(
  agenda: AgendaPainel,
  { totalCentavos, dataDesejada }: PedidoPainel,
  antes: Situacao,
  depois: Situacao,
): AgendaPainel {
  const noMes = ({ status, em }: Situacao) =>
    Number(status === 'VENDIDO' && diaDoInstante(em).startsWith(agenda.mes))
  const mudou = (conta: (situacao: Situacao) => boolean) =>
    Number(conta(depois)) - Number(conta(antes))
  const naAgenda = mudou(({ status }) => status !== 'NAO_VENDEU')
  return {
    ...agenda,
    vendidoCentavos: agenda.vendidoCentavos + (noMes(depois) - noMes(antes)) * totalCentavos,
    esperando: agenda.esperando + mudou(({ status }) => status === 'ENVIADO'),
    dias: agenda.dias.map((dia) =>
      dia.data === dataDesejada ? { ...dia, pedidos: dia.pedidos + naAgenda } : dia,
    ),
  }
}

function trocarStatus(cliente: QueryClient, pedido: PedidoPainel, antes: Situacao, depois: Situacao) {
  cliente.setQueriesData<NoCache>({ queryKey: chaves.pedidosTodos }, (dados) => {
    if (!dados) return dados
    if ('dias' in dados) return agendaComStatus(dados, pedido, antes, depois)
    if ('pages' in dados) return { ...dados, pages: comStatus(dados.pages, pedido.numero, depois) }
    return comStatus([dados], pedido.numero, depois)[0]
  })
}

/** Muda na hora em todas as listas e volta se o servidor recusar. */
export function useStatusDoPedido(pedido: PedidoPainel) {
  const { id, numero, status, statusEm, visto } = pedido
  const cliente = useQueryClient()
  const mudar = useMudancaNaHora<Situacao, PedidoPainel>({
    chave: ['status', numero],
    lista: chaves.pedidosTodos,
    atual: { status, em: statusEm },
    aplicar: (depois, antes) => trocarStatus(cliente, pedido, antes, depois),
    enviar: (novo) => mudarStatusDoPedido(numero, novo.status),
    aoConfirmar: () => {
      // No servidor, responder ao pedido também conta como visto.
      if (!visto) aplicarVistos(cliente, [id])
      void cliente.invalidateQueries({ queryKey: chaves.pedidosTodos })
    },
  })
  return (novo: StatusPedido) => mudar({ status: novo, em: new Date().toISOString() })
}

/** "2x Tulipas e 1x Cravos". Pedido só de assinatura não tem itens. */
export function tituloDoPedido({ itens, clube }: PedidoPainel) {
  if (!itens.length && clube) return nomeDaAssinatura(clube)
  return juntar(itens.map(({ quantidade, nome }) => `${quantidade}x ${nome}`))
}

/** "Entregar, manhã, dia 31/12". Pedido antigo não tem o período. */
export function combinado({ modalidade, periodo, dataDesejada }: PedidoPainel) {
  return [
    modalidade === 'ENTREGA' ? 'Entregar' : 'Retirar',
    periodo && (periodo === 'MANHA' ? 'manhã' : 'tarde'),
    dataDesejada === diaDoInstante() ? 'hoje' : `dia\u00a0${diaEMes(dataDesejada)}`,
  ]
    .filter(Boolean)
    .join(', ')
}
