import { type RefObject, useEffect, useState } from 'react'

/** Vira verdadeiro na primeira vez que `parte` do elemento aparece, e fica. */
export function useAVista(elemento: RefObject<Element | null>, parte = 0.12) {
  const [visto, setVisto] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const alvo = elemento.current
    const janela = alvo?.ownerDocument.defaultView
    if (!alvo || !janela || visto) return
    const observador = new janela.IntersectionObserver(
      (entradas) => {
        if (entradas.some(({ isIntersecting }) => isIntersecting)) setVisto(true)
      },
      { threshold: parte },
    )
    observador.observe(alvo)
    return () => observador.disconnect()
  }, [elemento, parte, visto])
  return visto
}
