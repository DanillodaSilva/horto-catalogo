/** Devolve false se não deu: a tela avisa "Não deu para copiar. Segure o texto para selecionar." */
export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    // Sem HTTPS (celular na rede local) ou sem permissão, navigator.clipboard não funciona.
    return copiarPelaSelecao(texto)
  }
}

function copiarPelaSelecao(texto: string) {
  const focado = document.activeElement
  const campo = document.createElement('textarea')
  campo.value = texto
  campo.readOnly = true
  campo.style.cssText = 'position:fixed;top:0;opacity:0'
  document.body.append(campo)
  campo.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    campo.remove()
    if (focado instanceof HTMLElement) focado.focus({ preventScroll: true })
  }
}
