const CHAVE = 'recarregada-em'
const INTERVALO_MS = 5 * 60_000

/**
 * Depois de publicar uma versão, os arquivos antigos deixam de existir. Recarregar busca os novos.
 * Uma vez só: se o arquivo continuar faltando, o erro segue para a tela.
 */
export function recarregarSeFaltarArquivo() {
  window.addEventListener('vite:preloadError', (evento) => {
    // Sem internet, recarregar trocaria a tela pela página de erro do navegador.
    if (!navigator.onLine) return
    try {
      const ultima = Number(sessionStorage.getItem(CHAVE) ?? 0)
      if (Date.now() - ultima < INTERVALO_MS) return
      sessionStorage.setItem(CHAVE, String(Date.now()))
    } catch {
      return
    }
    evento.preventDefault()
    location.reload()
  })
}
