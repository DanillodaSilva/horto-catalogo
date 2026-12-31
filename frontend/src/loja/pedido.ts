import type { Datas, LojaPublica, Modalidade, PedidoConflito } from '../api/tipos'
import { diaDaSemana, formatarData } from '../util/datas'

/** Um 409 traz tudo atualizado: passa para o catálogo, e as telas se ajustam a partir dele. */
export function aplicarConflito(loja: LojaPublica, conflito: PedidoConflito): LojaPublica {
  const mudancas = new Map(conflito.itens.map((item) => [item.produtoId, item]))
  return {
    ...loja,
    fazRetirada: conflito.fazRetirada,
    fazEntrega: conflito.fazEntrega,
    datas: conflito.datas,
    clube: conflito.clube,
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

/** Mensagem do campo "Dia", ou null. */
export function erroDaData(data: string, datas: Datas): string | null {
  if (!data) return 'Escolha um dia.'
  if (data < datas.primeira || data > datas.ultima) {
    return `Escolha um dia entre ${formatarData(datas.primeira)} e ${formatarData(datas.ultima)}.`
  }
  return dataVale(data, datas) ? null : 'A loja não atende nesse dia. Escolha outro.'
}

/** Na ordem da tela. A primeira é a que vem marcada. */
export function modalidadesDaLoja(loja: Pick<LojaPublica, 'fazRetirada' | 'fazEntrega'>) {
  const opcoes: { valor: Modalidade; rotulo: string }[] = []
  if (loja.fazEntrega) opcoes.push({ valor: 'ENTREGA', rotulo: 'Entregar' })
  if (loja.fazRetirada) opcoes.push({ valor: 'RETIRADA', rotulo: 'Retirar na loja' })
  return opcoes
}
