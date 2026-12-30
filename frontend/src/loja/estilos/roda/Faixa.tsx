import { useEffect, useRef } from 'react'
import { useMovimento } from '../../vivo/modoLeve'
import { registrar } from '../../vivo/ritmo'

const TEXTO = 'Flor na mesa, riso na sala. Buquê na mão, abraço certo. '
const VOLTA_MS = 26_000

/** Letreiro correndo, só enfeite. Dorme fora da tela, no modo leve e sem movimento. */
export function Faixa() {
  const faixa = useRef<HTMLDivElement>(null)
  const texto = useRef<HTMLDivElement>(null)
  const corre = useMovimento() === 'cheio'

  useEffect(() => {
    const fita = texto.current
    const janela = fita?.ownerDocument.defaultView
    if (!corre || !faixa.current || !fita || !janela?.IntersectionObserver) return
    let andou = 0
    let aVista = false
    const ritmo = registrar((dt) => {
      andou = (andou + dt / VOLTA_MS) % 1
      // Metade do texto é igual à outra: a volta não aparece.
      fita.style.transform = `translate3d(${andou * -50}%, 0, 0)`
      return aVista
    })
    const observador = new janela.IntersectionObserver(([entrada]) => {
      aVista = entrada?.isIntersecting ?? false
      if (aVista) ritmo.acordar()
    })
    observador.observe(faixa.current)
    return () => {
      ritmo.parar()
      observador.disconnect()
    }
  }, [corre])

  return (
    <div ref={faixa} className="roda-faixa" aria-hidden="true">
      <div ref={texto}>{TEXTO.repeat(6)}</div>
    </div>
  )
}
