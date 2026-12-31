import type { Cores, Visual } from '../api/tipos'

export interface Combinacao {
  id: 'JARDIM' | 'PETALA' | 'MATA' | 'SOL'
  nome: string
  cores: Cores
}

export const JARDIM: Combinacao = {
  id: 'JARDIM',
  nome: 'Jardim',
  cores: {
    fundo: '#faf5e6',
    papel: '#fffdf6',
    faixa: '#e1ebd3',
    botao: '#c3d8ae',
    preco: '#4d693b',
    texto: '#463729',
    contorno: '#b58e62',
  },
}

export const COMBINACOES: readonly Combinacao[] = [
  JARDIM,
  {
    id: 'PETALA',
    nome: 'Pétala',
    cores: {
      fundo: '#fcf3f0',
      papel: '#fffcfa',
      faixa: '#f6dfd9',
      botao: '#eebfb6',
      preco: '#97504a',
      texto: '#4b3234',
      contorno: '#c79a8a',
    },
  },
  {
    id: 'MATA',
    nome: 'Mata',
    cores: {
      fundo: '#f1f3e8',
      papel: '#fcfdf7',
      faixa: '#d5e0c6',
      botao: '#35573c',
      preco: '#35573c',
      texto: '#26331f',
      contorno: '#8f9c74',
    },
  },
  {
    id: 'SOL',
    nome: 'Sol',
    cores: {
      fundo: '#fdf6df',
      papel: '#fffdf4',
      faixa: '#f8e6ae',
      botao: '#efc862',
      preco: '#7d5a12',
      texto: '#46351a',
      contorno: '#c39a4b',
    },
  },
]

/** Na ordem do editor de visual, com o nome que aparece na tela. */
export const NOMES_DAS_CORES: readonly { cor: keyof Cores; nome: string }[] = [
  { cor: 'fundo', nome: 'Fundo' },
  { cor: 'papel', nome: 'Cartões' },
  { cor: 'faixa', nome: 'Faixas' },
  { cor: 'botao', nome: 'Botões' },
  { cor: 'preco', nome: 'Preços' },
  { cor: 'texto', nome: 'Textos' },
  { cor: 'contorno', nome: 'Contornos' },
]

/** A combinação com exatamente estas cores, se houver. */
export function combinacaoDasCores(cores: Cores): Combinacao | undefined {
  return COMBINACOES.find((combinacao) =>
    NOMES_DAS_CORES.every(({ cor }) => combinacao.cores[cor] === cores[cor].toLowerCase()),
  )
}

/** O painel, o admin e as páginas do sistema usam sempre este. */
export const TEMA_PADRAO: Pick<Visual, 'cores' | 'letra' | 'cantos'> = {
  cores: JARDIM.cores,
  letra: 'GILDA',
  cantos: 14,
}
