/**
 * Branco e cinza, sem letra de título: enquanto o tema da loja não chega, uma loja não pode
 * piscar com a cara de outra. Sem importar nada, porque main.tsx usa.
 */
const NEUTRO: Record<string, string> = {
  '--fundo': '#ffffff',
  '--papel': '#ffffff',
  '--faixa': '#ececec',
  '--botao': '#2a2a2a',
  '--preco': '#2a2a2a',
  '--texto': '#2a2a2a',
  '--contorno': '#c7c7c7',
  '--linha': '#ececec',
  '--texto-botao': '#ffffff',
  '--letra-titulo': 'Nunito',
}

export function aplicarTemaNeutro(elemento: HTMLElement) {
  for (const [nome, valor] of Object.entries(NEUTRO)) elemento.style.setProperty(nome, valor)
}

/** Volta às cores da gestão, que estão no CSS: loja pausada ou desconhecida. */
export function limparTema(elemento: HTMLElement) {
  elemento.removeAttribute('style')
}
