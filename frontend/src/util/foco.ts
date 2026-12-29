import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

/**
 * Ao trocar de tela, volta ao alto e foca o h1, para o leitor de tela anunciar onde está.
 * Usar uma vez por parte, no componente que envolve as rotas.
 */
export function useFocoNoTitulo() {
  const { pathname } = useLocation()
  const anterior = useRef(pathname)

  useEffect(() => {
    if (anterior.current === pathname) return
    anterior.current = pathname
    window.scrollTo(0, 0)

    const focar = () => {
      const titulo = document.querySelector('h1')
      if (!titulo) return false
      titulo.tabIndex = -1
      titulo.focus({ preventScroll: true })
      return true
    }
    if (focar()) return

    // A tela ainda está carregando: espera o título, a não ser que a pessoa já tenha seguido.
    const focado = document.activeElement
    const observador = new MutationObserver(() => {
      const atual = document.activeElement
      const seguiu = atual !== focado && atual !== document.body
      if (seguiu || focar()) observador.disconnect()
    })
    observador.observe(document.body, { childList: true, subtree: true })
    return () => observador.disconnect()
  }, [pathname])
}
