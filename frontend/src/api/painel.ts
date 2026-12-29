import { chamar } from './cliente'
import { formularioDaFoto } from './foto'
import type {
  Atendimento,
  AtendimentoEntrada,
  LinkPainel,
  PedidoPainel,
  PedidosPainel,
  Periodo,
  ProdutoAlteracao,
  ProdutoEntrada,
  ProdutoPainel,
  StatusPedido,
} from './tipos'

export function listarProdutos() {
  return chamar<{ produtos: ProdutoPainel[]; limite: number }>('GET', '/api/painel/produtos')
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
}) {
  const consulta = new URLSearchParams({ periodo: filtro.periodo })
  if (filtro.status) consulta.set('status', filtro.status)
  if (filtro.antesDe !== undefined) consulta.set('antesDe', String(filtro.antesDe))
  return chamar<PedidosPainel>('GET', `/api/painel/pedidos?${consulta}`)
}

export function mudarStatusDoPedido(numero: number, status: StatusPedido) {
  return chamar<PedidoPainel>('PUT', `/api/painel/pedidos/${numero}/status`, { status })
}

export function buscarAtendimento() {
  return chamar<Atendimento>('GET', '/api/painel/atendimento')
}

export function salvarAtendimento(atendimento: AtendimentoEntrada) {
  return chamar<Atendimento>('PUT', '/api/painel/atendimento', atendimento)
}

export function buscarLink() {
  return chamar<LinkPainel>('GET', '/api/painel/link')
}
