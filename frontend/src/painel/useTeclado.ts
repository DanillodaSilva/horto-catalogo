import { useEffect } from 'react'

/**
 * No iPhone o teclado cobre a página sem encolher a janela, e o que está preso embaixo some atrás
 * dele. Guarda a altura coberta em --teclado. No Android a janela já encolhe e o valor fica em 0.
 */
export function useTeclado() {
  useEffect(() => {
    const visivel = window.visualViewport
    if (!visivel) return
    const raiz = document.documentElement
    const medir = () => {
      // Com zoom de pinça a conta não vale.
      const coberta =
        visivel.scale > 1.01 ? 0 : window.innerHeight - visivel.height - visivel.offsetTop
      raiz.style.setProperty('--teclado', `${coberta > 60 ? Math.round(coberta) : 0}px`)
    }
    visivel.addEventListener('resize', medir)
    visivel.addEventListener('scroll', medir)
    return () => {
      visivel.removeEventListener('resize', medir)
      visivel.removeEventListener('scroll', medir)
      raiz.style.removeProperty('--teclado')
    }
  }, [])
}
