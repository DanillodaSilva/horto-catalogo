import { chamar } from './cliente'
import type { LojaPublica, PedidoCriado, PedidoEntrada } from './tipos'

const pedirLoja = () => chamar<LojaPublica>('GET', '/api/publico/loja')
let adiantada: Promise<LojaPublica> | null = null

/** Uma falha aqui aparece para quem chamar buscarLoja(). */
export function adiantarLoja() {
  adiantada = pedirLoja()
  return adiantada
}

/** A primeira vez usa a resposta adiantada, se houver; as outras vão ao servidor. */
export function buscarLoja() {
  const pedido = adiantada ?? pedirLoja()
  adiantada = null
  return pedido
}

/** Em falha de rede, repetir com a mesma `chave`. O texto do cartão nunca entra aqui. */
export function criarPedido(pedido: PedidoEntrada) {
  return chamar<PedidoCriado>('POST', '/api/publico/pedidos', pedido)
}
