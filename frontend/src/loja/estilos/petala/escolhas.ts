import type { Cores, ProdutoPublico } from '../../../api/tipos'
import { contraste } from '../../../tema/contraste'
import { maisNovos, opcoesDaSecao } from '../../comum/secoes'

const OCASIOES = [
  { valor: 'AMOR', rotulo: 'Um amor', cartao: 'Eu escolheria você de novo.' },
  { valor: 'MAE', rotulo: 'Minha mãe', cartao: 'Mãe, obrigado por tudo que eu nem percebi.' },
  { valor: 'ANIVERSARIO', rotulo: 'Um aniversário', cartao: 'Feliz aniversário! Que seja um ano bonito.' },
  { valor: 'DESCULPA', rotulo: 'Pedir desculpa', cartao: 'Errei. Posso tentar de novo?' },
  { valor: 'CASA', rotulo: 'Minha casa', cartao: 'Para mim, porque hoje eu mereço.' },
] as const

/** As que servem para escrever a alguém. */
export const IDEIAS_DE_CARTAO = OCASIOES.slice(0, 4)

/** Folga acima de 4,5: o fundo das ocasiões é um pouco mais claro que a cor de abertura. */
export const faixaSome = ({ faixa, abertura }: Cores) => contraste(faixa, abertura) < 7

export interface Escolha {
  valor: string
  rotulo: string
  produto: ProdutoPublico
  /** Sugestão para o cartão. Nula quando a lista é a dos mais novos. */
  cartao: string | null
}

/** As ocasiões com produto, cada uma com o mais novo. Com menos de duas, os 3 mais novos da loja. */
export function escolhasDaLoja(produtos: readonly ProdutoPublico[]): {
  porOcasiao: boolean
  escolhas: Escolha[]
} {
  const escolhas = opcoesDaSecao(produtos, 'OCASIOES').flatMap(({ valor, produtos: [produto] }) => {
    const ocasiao = OCASIOES.find((opcao) => opcao.valor === valor)
    return ocasiao && produto ? [{ ...ocasiao, produto }] : []
  })
  if (escolhas.length) return { porOcasiao: true, escolhas }
  return {
    porOcasiao: false,
    escolhas: maisNovos(produtos, 3).map((produto) => ({
      valor: String(produto.id),
      rotulo: produto.nome,
      produto,
      cartao: null,
    })),
  }
}
