import type { Visual } from '../api/tipos'
import { corDoTextoDoBotao } from './contraste'
import { carregarLetra, LETRAS } from './letras'

export type VisualDoTema = Pick<Visual, 'cores' | 'letra' | 'cantos'>

/** --suave e --linha ficam de fora: o CSS calcula sozinho. */
export function variaveisDoTema({ cores, letra, cantos }: VisualDoTema): Record<string, string> {
  return {
    '--fundo': cores.fundo,
    '--papel': cores.papel,
    '--faixa': cores.faixa,
    '--botao': cores.botao,
    '--preco': cores.preco,
    '--texto': cores.texto,
    '--contorno': cores.contorno,
    '--texto-botao': corDoTextoDoBotao(cores),
    '--cantos': `${cantos}px`,
    '--letra-titulo': `"${LETRAS[letra].nome}"`,
  }
}

function definir(elemento: HTMLElement, variaveis: Record<string, string>) {
  for (const [nome, valor] of Object.entries(variaveis)) elemento.style.setProperty(nome, valor)
}

/** No site, em document.documentElement. Na prévia e em cartões, usar <Tema>. */
export function aplicarTema(elemento: HTMLElement, visual: VisualDoTema) {
  definir(elemento, variaveisDoTema(visual))
  carregarLetra(visual.letra)
}

/**
 * Branco e cinza, sem letra de título: enquanto o tema da loja não chega, uma loja não pode
 * piscar com a cara de outra. A --linha calculada (esqueleto) dá #ececec.
 */
export function aplicarTemaNeutro(elemento: HTMLElement) {
  definir(elemento, {
    '--fundo': '#ffffff',
    '--papel': '#ffffff',
    '--faixa': '#ececec',
    '--botao': '#ececec',
    '--preco': '#463729',
    '--texto': '#463729',
    '--contorno': '#c7c7c7',
    '--texto-botao': '#463729',
    '--letra-titulo': 'Nunito',
  })
}
