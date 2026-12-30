import type { ComponentType } from 'react'
import type { LojaDaPagina } from '../filtro'
import type { Voo } from '../vivo/vooAteSacola'

export interface PropsDaPagina {
  loja: LojaDaPagina
  /** Dentro do quadro da administração: nada se mexe, navega ou grava. */
  previa: boolean
}

export type FormaDaPetala = 'petala' | 'folha' | 'brilho'

/** O que cada estilo implementa em estilos/<x>/index.tsx. Ver docs/contratos.md, 6.3. */
export interface DefinicaoDoEstilo {
  /**
   * Primeira tela, ideia própria, <Grade>, <Clube> e <Sobre>. Sem Topo, Rodape, janelas nem canvas.
   * A primeira tela leva `data-inicio`, e o bloco de texto dela, `data-texto-do-inicio`: é por eles
   * que o topo fica sólido e a chuva de fundo para.
   */
  Pagina: ComponentType<PropsDaPagina>
  /** Só o desenho. Tempo, toque e marca da aba são de vivo/Abertura. Até 2000 ms. */
  abertura: { Desenho: ComponentType<{ nome: string }>; duracaoMs: number } | null
  /** Sem ele, a foto voa. */
  voo?: Voo
  /** Cada cor é "#claro/#escuro", o degradê da pétala, ou uma cor só. */
  petalas: { cores: readonly string[]; forma: FormaDaPetala; fundo: boolean }
  /** `alvo` é o id da seção. Item sem seção na página some sozinho. */
  navegacao: readonly { rotulo: string; alvo: string }[]
  /** Só o desenho do rodapé. O conteúdo é de comum/Rodape; a composição, do CSS do estilo. */
  enfeiteDoRodape?: ComponentType
  textos: { cenaTitulo: string; cenaApoio: string; clubeTitulo: string; clubeApoio: string }
}
