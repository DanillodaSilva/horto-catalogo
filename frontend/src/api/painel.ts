import { chamar } from './cliente'
import { formularioDaFoto } from './foto'
import type {
  AgendaPainel,
  Atendimento,
  AtendimentoEntrada,
  ClubeEntrada,
  ClubePainel,
  LinkPainel,
  PedidoPainel,
  PedidosNovos,
  PedidosPainel,
  Periodo,
  ProdutoAlteracao,
  ProdutoEntrada,
  ProdutoPainel,
  ProdutosPainel,
  StatusPedido,
} from './tipos'

export function listarProdutos() {
  return chamar<ProdutosPainel>('GET', '/api/painel/produtos')
}

export function criarProduto(produto: ProdutoEntrada) {
  return chamar<ProdutoPainel>('POST', '/api/painel/produtos', produto)
}

export function alterarProduto(id: number, produto: ProdutoAlteracao) {
  return chamar<ProdutoPainel>('PUT', `/api/painel/produtos/${id}`, produto)
}

export function mudarVenda(id: number, aVenda: boolean) {
  return chamar<ProdutoPainel>('PUT', `/api/painel/produtos/${id}/venda`, { aVenda })
}

export function excluirProduto(id: number) {
  return chamar<undefined>('DELETE', `/api/painel/produtos/${id}`)
}

/** A foto já vem reduzida: ver EscolhaDeFoto. */
export function enviarFotoDeProduto(foto: Blob) {
  return chamar<{ id: string }>('POST', '/api/painel/midia', formularioDaFoto(foto))
}

/** `antesDe`: o menor número já recebido, para a página seguinte. */
export function listarPedidos(filtro: {
  periodo: Periodo
  status?: StatusPedido
  antesDe?: number
  /** Só os que têm assinatura de flores. */
  assinatura?: boolean
}) {
  const consulta = new URLSearchParams({ periodo: filtro.periodo })
  if (filtro.status) consulta.set('status', filtro.status)
  if (filtro.antesDe !== undefined) consulta.set('antesDe', String(filtro.antesDe))
  if (filtro.assinatura) consulta.set('assinatura', 'true')
  return chamar<PedidosPainel>('GET', `/api/painel/pedidos?${consulta}`)
}

/** Pela data da entrega, de `dia` a `ate`, em ordem de data. Até 200. */
export function listarPedidosDoDia(dia: string, ate: string) {
  const consulta = new URLSearchParams({ dia, ate })
  return chamar<PedidosPainel>('GET', `/api/painel/pedidos?${consulta}`)
}

/** O mês, os que esperam resposta e os próximos 7 dias. */
export function buscarAgenda() {
  return chamar<AgendaPainel>('GET', '/api/painel/pedidos/agenda')
}

export function mudarStatusDoPedido(numero: number, status: StatusPedido) {
  return chamar<PedidoPainel>('PUT', `/api/painel/pedidos/${numero}/status`, { status })
}

/** Resposta pequena: presa por mais que isto, vale mais perguntar de novo. */
const LIMITE_DOS_NOVOS_MS = 8_000

/** Os que ninguém do horto viu ainda. Também mantém a sessão viva com o painel aberto. */
export function listarPedidosNovos() {
  return chamar<PedidosNovos>('GET', '/api/painel/pedidos/novos', undefined, LIMITE_DOS_NOVOS_MS)
}

/** De 1 a 100 ids por vez. Repetir não muda nada. */
export function marcarPedidosVistos(ids: readonly number[]) {
  return chamar<undefined>('POST', '/api/painel/pedidos/vistos', { ids })
}

export function buscarAtendimento() {
  return chamar<Atendimento>('GET', '/api/painel/atendimento')
}

export function salvarAtendimento(atendimento: AtendimentoEntrada) {
  return chamar<Atendimento>('PUT', '/api/painel/atendimento', atendimento)
}

export function buscarClube() {
  return chamar<ClubePainel>('GET', '/api/painel/clube')
}

export function salvarClube(clube: ClubeEntrada) {
  return chamar<ClubePainel>('PUT', '/api/painel/clube', clube)
}

export function buscarLink() {
  return chamar<LinkPainel>('GET', '/api/painel/link')
}
