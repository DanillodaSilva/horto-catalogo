import type { Visual } from '../api/tipos'
import { luminancia, textoSobre } from './contraste'
import { carregarLetra, LETRAS } from './letras'

export type VisualDoTema = Pick<Visual, 'cores' | 'letra' | 'cantos'>

const ERRO = {
  claro: { '--erro': '#a10a2a', '--erro-claro': '#fff3f3', '--borda-erro': '#b00d2f' },
  escuro: { '--erro': '#ff9fb1', '--erro-claro': '#36111c', '--borda-erro': '#ff8aa0' },
}

/** --suave, --borda-campo e --linha ficam de fora: o CSS calcula sozinho. */
export function variaveisDoTema({ cores, letra, cantos }: VisualDoTema): Record<string, string> {
  const { nome, pesos } = LETRAS[letra]
  const escuro = luminancia(cores.papel) < 0.2
  return {
    '--fundo': cores.fundo,
    '--papel': cores.papel,
    '--faixa': cores.faixa,
    '--botao': cores.botao,
    '--preco': cores.preco,
    '--texto': cores.texto,
    '--contorno': cores.contorno,
    '--abertura': cores.abertura,
    '--texto-botao': textoSobre(cores.botao, cores),
    '--texto-faixa': textoSobre(cores.faixa, cores),
    '--texto-preco': textoSobre(cores.preco, cores),
    '--texto-abertura': textoSobre(cores.abertura, cores),
    '--cantos': `${cantos}px`,
    '--letra-titulo': `"${nome}"`,
    '--peso-titulo': String(pesos[0]),
    '--peso-marca': String(pesos[1]),
    'color-scheme': escuro ? 'dark' : 'light',
    ...ERRO[escuro ? 'escuro' : 'claro'],
  }
}

/** Na raiz de um documento: o do site ou o da prévia. Em cartões do admin, usar <Tema>. */
export function aplicarTema(elemento: HTMLElement, visual: VisualDoTema) {
  // As do tema neutro que a loja não troca (--linha) voltam ao cálculo do CSS.
  elemento.style.removeProperty('--linha')
  for (const [nome, valor] of Object.entries(variaveisDoTema(visual))) {
    elemento.style.setProperty(nome, valor)
  }
  void carregarLetra(visual.letra)
}
