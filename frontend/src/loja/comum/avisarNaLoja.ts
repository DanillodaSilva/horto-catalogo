let lugar: HTMLElement | null = null
let sumir: ReturnType<typeof setTimeout> | undefined
let fechar: ReturnType<typeof setTimeout> | undefined

const TEMPO_MS = 2400
/** Frase comprida não se lê em 2,4 s. */
const TEMPO_DE_FRASE_MS = 5000

/** AvisoDaLoja registra o elemento; ele já existe vazio para o leitor de tela acompanhar. */
export function lugarDoAviso(elemento: HTMLElement | null) {
  lugar = elemento
  if (elemento) return
  clearTimeout(sumir)
  clearTimeout(fechar)
}

/** Aviso rápido, um por vez. É popover para ficar por cima de um <dialog> aberto. */
export function avisarNaLoja(texto: string): void {
  const aviso = lugar
  if (!aviso) return
  clearTimeout(sumir)
  clearTimeout(fechar)
  aviso.textContent = texto
  // Reabrir leva para o alto da pilha, acima da janela que abriu depois.
  aviso.hidePopover?.()
  aviso.showPopover?.()
  aviso.dataset.visivel = ''
  sumir = setTimeout(
    () => {
      delete aviso.dataset.visivel
      fechar = setTimeout(() => {
        aviso.hidePopover?.()
        aviso.textContent = ''
      }, 400)
    },
    texto.length > 40 ? TEMPO_DE_FRASE_MS : TEMPO_MS,
  )
}
