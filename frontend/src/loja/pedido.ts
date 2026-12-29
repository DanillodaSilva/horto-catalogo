import type { Datas, LojaPublica, Modalidade, PedidoConflito, PedidoCriado } from '../api/tipos'
import { diaDaSemana, formatarData } from '../util/datas'
import { precoNaMensagem } from '../util/preco'

/** Texto que a pessoa envia pelo WhatsApp. Nomes e valores são os que o servidor gravou. */
export function montarMensagem(nomeDaLoja: string, pedido: PedidoCriado, cartao: string) {
  const entrega = pedido.modalidade === 'ENTREGA'
  // Meio emoji, cortado no limite de 200, faria encodeURIComponent falhar.
  const recado = cartao.replace(/\r\n?/g, '\n').replace(/\p{Surrogate}/gu, '').trim()
  const itens = pedido.itens.map(
    ({ quantidade, nome, subtotalCentavos }) =>
      `${quantidade}x ${nome} - ${precoNaMensagem(subtotalCentavos)}`,
  )
  const fim = [
    `Total: ${precoNaMensagem(pedido.totalCentavos)}${entrega ? ' (entrega a combinar)' : ''}`,
    `Data: ${formatarData(pedido.dataDesejada)}`,
    entrega ? 'Entrega: vou mandar o endereço' : 'Retirada na loja',
  ]
  if (recado) fim.push(`Cartão: "${recado}"`)
  return [
    `Olá! Quero fazer este pedido na ${nomeDaLoja}:`,
    [`Pedido ${pedido.numero}`, ...itens].join('\n'),
    fim.join('\n'),
  ].join('\n\n')
}

/** Um 409 traz tudo atualizado: passa para o catálogo, e as telas se ajustam a partir dele. */
export function aplicarConflito(loja: LojaPublica, conflito: PedidoConflito): LojaPublica {
  const mudancas = new Map(conflito.itens.map((item) => [item.produtoId, item]))
  return {
    ...loja,
    fazRetirada: conflito.fazRetirada,
    fazEntrega: conflito.fazEntrega,
    datas: conflito.datas,
    produtos: loja.produtos.flatMap((produto) => {
      const mudou = mudancas.get(produto.id)
      if (!mudou) return [produto]
      if (mudou.situacao === 'INDISPONIVEL') return []
      return [
        {
          ...produto,
          emFalta: mudou.situacao === 'EM_FALTA',
          precoCentavos: mudou.precoCentavos ?? produto.precoCentavos,
        },
      ]
    }),
  }
}

export function dataVale(data: string, { primeira, ultima, diasSemana }: Datas) {
  return data >= primeira && data <= ultima && diasSemana.includes(diaDaSemana(data))
}

/** Mensagem do campo "Escolha a data", ou null. */
export function erroDaData(data: string, datas: Datas): string | null {
  if (!data) return 'Escolha uma data.'
  if (data < datas.primeira || data > datas.ultima) {
    return `Escolha uma data entre ${formatarData(datas.primeira)} e ${formatarData(datas.ultima)}.`
  }
  return dataVale(data, datas) ? null : 'A loja não atende nesse dia. Escolha outra data.'
}

export function modalidadesDaLoja(loja: Pick<LojaPublica, 'fazRetirada' | 'fazEntrega'>) {
  const opcoes: { valor: Modalidade; rotulo: string }[] = []
  if (loja.fazRetirada) opcoes.push({ valor: 'RETIRADA', rotulo: 'Retirar na loja' })
  if (loja.fazEntrega) opcoes.push({ valor: 'ENTREGA', rotulo: 'Receber em casa' })
  return opcoes
}
