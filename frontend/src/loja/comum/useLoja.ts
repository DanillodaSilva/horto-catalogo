import { createContext, useContext } from 'react'
import type {
  LojaPublica,
  ProdutoPublico,
  RitmoDoClube,
  TamanhoDoClube,
} from '../../api/tipos'
import type { LojaDaPagina } from '../filtro'
import type { DefinicaoDoEstilo } from './contrato'

export interface AcoesDaLoja {
  abrirProduto(id: number): void
  /** O item entra na hora; a animação é só enfeite e sai de `origem`. */
  porNaSacola(produto: ProdutoPublico, quantidade: number, origem?: Element | null): void
  porAssinatura(tamanho: TamanhoDoClube, ritmo: RitmoDoClube, origem?: Element | null): void
  abrirSacola(): void
  abrirFavoritas(): void
  /** Estouro de pétalas neste ponto da janela. */
  chuva(x: number, y: number, quantidade: number): void
}

export interface ValorDaLoja extends AcoesDaLoja {
  loja: LojaDaPagina
  previa: boolean
  estilo: DefinicaoDoEstilo
  /** A resposta inteira do servidor. Nula na prévia. */
  publica: LojaPublica | null
}

export const ContextoDaLoja = createContext<ValorDaLoja | null>(null)

/** Tudo que um estilo ou uma peça precisa saber e pedir. Não muda quando a sacola muda. */
export function useLoja(): ValorDaLoja {
  const valor = useContext(ContextoDaLoja)
  if (!valor) throw new Error('useLoja precisa estar dentro da loja')
  return valor
}
