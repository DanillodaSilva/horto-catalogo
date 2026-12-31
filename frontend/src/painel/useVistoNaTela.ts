import { type RefObject, useEffect, useEffectEvent } from 'react'
import { useAvisos } from './avisos/contexto'

const PARA_CONTAR_MS = 2_000

/** Conta como visto depois de 2 s seguidos com metade do cartão na tela e a aba à frente. */
export function useVistoNaTela(ref: RefObject<HTMLElement | null>, id: number, visto: boolean) {
  const { marcarVisto } = useAvisos()
  const marcar = useEffectEvent(() => marcarVisto(id))

  useEffect(() => {
    const cartao = ref.current
    if (visto || !cartao || typeof IntersectionObserver === 'undefined') return
    let naTela = false
    let espera: ReturnType<typeof setTimeout> | undefined
    const conferir = () => {
      clearTimeout(espera)
      if (naTela && !document.hidden) espera = setTimeout(marcar, PARA_CONTAR_MS)
    }
    const observador = new IntersectionObserver(
      (mudancas) => {
        naTela = (mudancas.at(-1)?.intersectionRatio ?? 0) >= 0.5
        conferir()
      },
      { threshold: 0.5 },
    )
    observador.observe(cartao)
    document.addEventListener('visibilitychange', conferir)
    return () => {
      clearTimeout(espera)
      observador.disconnect()
      document.removeEventListener('visibilitychange', conferir)
    }
  }, [ref, id, visto])
}
