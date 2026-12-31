import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'

/**
 * Ao trocar de tela, volta ao alto e foca o h1, para o leitor de tela anunciar onde está.
 * Usar uma vez por parte, no componente que envolve as rotas. Rotas com a mesma `chave` são a
 * mesma tela: abrir uma janela por cima não rola nem muda o foco.
 */
export function useFocoNoTitulo(chave?: string) {
  const { pathname } = useLocation()
  const tela = chave ?? pathname
  const anterior = useRef(tela)

  useEffect(() => {
    if (anterior.current === tela) return
    anterior.current = tela
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })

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
  }, [tela])
}
