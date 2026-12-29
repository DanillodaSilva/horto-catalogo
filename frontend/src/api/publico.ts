import { chamar } from './cliente'
import type { LojaPublica, PedidoCriado, PedidoEntrada } from './tipos'

export function buscarLoja() {
  return chamar<LojaPublica>('GET', '/api/publico/loja')
}

/** Em falha de rede, repetir com a mesma `chave`. O texto do cartão nunca entra aqui. */
export function criarPedido(pedido: PedidoEntrada) {
  return chamar<PedidoCriado>('POST', '/api/publico/pedidos', pedido)
}
