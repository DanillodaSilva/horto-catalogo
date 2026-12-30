import type { LojaPublica, PedidoConflito, PedidoEntrada } from '../../api/tipos'
import { ErroApi, ErroSemInternet } from '../../api/cliente'
import { valorDoClube } from '../clube/calculo'
import { conferir } from '../lista'
import { dataVale } from '../pedido'
import type { PedidoDaMensagem } from './mensagem'
import { type EstadoDaSacola, somar } from './estado'

/**
 * O corpo do POST, campo a campo: nome, telefone, endereço e cartão nunca passam por aqui.
 * Nulo enquanto a pessoa não escolheu o período.
 */
export function montarEntrada(sacola: EstadoDaSacola, loja: LojaPublica): PedidoEntrada | null {
  const { chave, envio, clube } = sacola
  if (!envio.periodo) return null
  const { vivos, clubeCentavos, totalCentavos } = somar(sacola, loja)
  return {
    chave,
    itens: vivos.map(({ item }) => ({ produtoId: item.produtoId, quantidade: item.quantidade })),
    dataDesejada: envio.data,
    periodo: envio.periodo,
    modalidade: envio.modalidade,
    clube:
      clube && clubeCentavos !== null
        ? { tamanho: clube.tamanho, ritmo: clube.ritmo, vistoCentavos: clubeCentavos }
        : null,
    totalVistoCentavos: totalCentavos,
  }
}

/** O pedido como está na tela, para conferir antes de enviar. O número só o servidor tem. */
export function pedidoParaConferir(sacola: EstadoDaSacola, loja: LojaPublica): PedidoDaMensagem {
  const { envio, clube } = sacola
  const { vivos, clubeCentavos, totalCentavos } = somar(sacola, loja)
  const tamanho = loja.clube?.tamanhos.find((opcao) => opcao.tamanho === clube?.tamanho)
  return {
    numero: null,
    itens: vivos.map(({ item, produto }) => ({
      nome: produto.nome,
      precoCentavos: produto.precoCentavos,
      quantidade: item.quantidade,
      subtotalCentavos: produto.precoCentavos * item.quantidade,
    })),
    totalCentavos,
    dataDesejada: envio.data,
    periodo: envio.periodo || 'MANHA',
    modalidade: envio.modalidade,
    clube:
      clube && tamanho && clubeCentavos !== null
        ? {
            tamanho: clube.tamanho,
            ritmo: clube.ritmo,
            nome: tamanho.nome,
            centavos: clubeCentavos,
          }
        : null,
  }
}

export function textoDaFalha(erro: unknown) {
  if (erro instanceof ErroSemInternet) return 'Sem internet. Seus dados continuam aqui.'
  if (erro instanceof ErroApi && erro.status === 429) {
    return 'Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo.'
  }
  return 'Não deu para enviar. Seus dados continuam aqui.'
}

/** Para onde levar a pessoa depois de um 409: a primeira mudança que ela precisa ver. */
export function passoDoConflito(
  { itens, envio, clube }: EstadoDaSacola,
  antes: LojaPublica,
  depois: LojaPublica,
  conflito: PedidoConflito,
): 'itens' | 'entrega' {
  const agora = conferir(itens, depois.produtos)
  const mudouValor = agora.vivos.some(
    ({ produto }) =>
      antes.produtos.find(({ id }) => id === produto.id)?.precoCentavos !== produto.precoCentavos,
  )
  const valor = (loja: LojaPublica) =>
    clube && valorDoClube(loja.clube, clube.tamanho, clube.ritmo)?.mensalCentavos
  if (agora.sairam.length || mudouValor || valor(antes) !== valor(depois)) return 'itens'
  const ofertas = { RETIRADA: conflito.fazRetirada, ENTREGA: conflito.fazEntrega }
  if (!dataVale(envio.data, conflito.datas) || !ofertas[envio.modalidade]) return 'entrega'
  return 'itens'
}
