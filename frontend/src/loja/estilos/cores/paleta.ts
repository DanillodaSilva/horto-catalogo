import type { ProdutoPublico } from '../../../api/tipos'
import { maisNovos, opcoesDaSecao } from '../../comum/secoes'

/** Os cinco pares do estilo. O resto das cores da loja sai daqui, em cores.css. */
export const PALETA = [
  { valor: 'AMARELO', nome: 'Amarelo', fundo: '#ffc62e' },
  { valor: 'VERMELHO', nome: 'Vermelho', fundo: '#c4122f' },
  { valor: 'AZUL', nome: 'Azul', fundo: '#2f3fb4' },
  { valor: 'BRANCO', nome: 'Branco', fundo: '#f0ead9' },
  { valor: 'ROSA', nome: 'Rosa', fundo: '#f7a1b8' },
] as const

export interface CorDaLoja {
  valor: string
  nome: string
  fundo: string
  /** À venda, do mais novo para o mais antigo. */
  produtos: ProdutoPublico[]
}

/** Só as cores com produto à venda. Menos de duas: vazio. */
export function coresDaLoja(produtos: readonly ProdutoPublico[]): CorDaLoja[] {
  return opcoesDaSecao(produtos, 'COR').flatMap(({ valor, produtos: daCor }) => {
    const cor = PALETA.find((opcao) => opcao.valor === valor)
    return cor ? [{ ...cor, produtos: daCor }] : []
  })
}

/**
 * A cor marcada e o produto do disco. Antes do primeiro toque valem as cores do cadastro: a que
 * for igual a uma das cinco já vem marcada; se nenhuma for, fica o produto mais novo.
 */
export function escolhaAtual(
  produtos: readonly ProdutoPublico[],
  tocada: string | null,
  abertura: string,
) {
  const cores = coresDaLoja(produtos)
  const cor =
    cores.find(({ valor }) => valor === tocada) ??
    cores.find(({ fundo }) => fundo === abertura.toLowerCase())
  return { cores, cor, produto: cor?.produtos[0] ?? maisNovos(produtos, 1)[0] }
}
