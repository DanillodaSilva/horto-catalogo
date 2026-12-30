import type { CampoExtra, ProdutoPublico } from '../../api/tipos'

/** Os produtos já chegam do mais novo para o mais antigo. */
const aVenda = ({ emFalta }: ProdutoPublico) => !emFalta
const comFoto = ({ fotoId }: ProdutoPublico) => fotoId !== null

const ORDEM: Record<CampoExtra, readonly string[]> = {
  OCASIOES: ['AMOR', 'MAE', 'ANIVERSARIO', 'DESCULPA', 'CASA'],
  LUZ: ['SOMBRA', 'CLARO', 'MANHA', 'PLENO'],
  COR: ['AMARELO', 'VERMELHO', 'AZUL', 'BRANCO', 'ROSA'],
}

function marcacoes(produto: ProdutoPublico, campo: CampoExtra): readonly string[] {
  if (campo === 'OCASIOES') return produto.ocasioes
  if (campo === 'LUZ') return produto.luz
  return produto.cor ? [produto.cor] : []
}

export interface OpcaoDaSecao {
  valor: string
  produtos: ProdutoPublico[]
}

/** Só o que tem produto à venda. Com menos de 2 opções, vazio: a seção mostra os 3 mais novos. */
export function opcoesDaSecao(
  produtos: readonly ProdutoPublico[],
  campo: CampoExtra,
): OpcaoDaSecao[] {
  const opcoes = ORDEM[campo]
    .map((valor) => ({
      valor,
      produtos: produtos.filter((item) => aVenda(item) && marcacoes(item, campo).includes(valor)),
    }))
    .filter((opcao) => opcao.produtos.length > 0)
  return opcoes.length < 2 ? [] : opcoes
}

/** À venda, com ou sem foto. */
export function maisNovos(produtos: readonly ProdutoPublico[], quantos: number): ProdutoPublico[] {
  return produtos.filter(aVenda).slice(0, quantos)
}

function completar(produtos: readonly ProdutoPublico[], total: number, minimo: number) {
  const bons = produtos.filter((produto) => aVenda(produto) && comFoto(produto)).slice(0, total)
  if (bons.length < minimo) return []
  return Array.from({ length: total }, (_, indice) => bons[indice % bons.length] as ProdutoPublico)
}

/** 8 pétalas. De 4 a 7, repete; menos de 4, vazio: mostrar uma foto só. */
export function paraRoda(produtos: readonly ProdutoPublico[]): ProdutoPublico[] {
  return completar(produtos, 8, 4)
}

/** 6 fotos. De 2 a 5, repete; menos de 2, vazio: mostrar a capa. */
export function paraMural(produtos: readonly ProdutoPublico[]): ProdutoPublico[] {
  return completar(produtos, 6, 2)
}
