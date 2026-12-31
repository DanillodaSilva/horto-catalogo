import { useEffect, useRef } from 'react'
import { useMovimento } from '../../vivo/modoLeve'
import { registrar } from '../../vivo/ritmo'
import { EM_PE, FOLHAS } from './arquivosDasFolhas'

/** Nem no alto da página elas fecham de vez: a foto aparece entre as duas. */
const ABERTURA_MINIMA = 0.24
const FORA = 88
const GIRO = 9

/**
 * Duas samambaias que se abrem com a rolagem da primeira tela. main.tsx já as pediu: com
 * decoding="sync", aparecem no mesmo quadro que o título.
 */
export function Folhas() {
  const camada = useRef<HTMLDivElement>(null)
  const cheio = useMovimento() === 'cheio'

  useEffect(() => {
    const elemento = camada.current
    const inicio = elemento?.closest<HTMLElement>('[data-inicio]')
    const janela = elemento?.ownerDocument.defaultView
    if (!elemento || !inicio || !janela?.IntersectionObserver || !cheio) return
    const folhas = [...elemento.children] as HTMLElement[]
    let caminho = 1
    let rolagem = 0
    const { acordar, parar } = registrar(() => {
      const aberta = ABERTURA_MINIMA + (1 - ABERTURA_MINIMA) * Math.min(1, Math.max(0, rolagem))
      folhas.forEach((folha, indice) => {
        const sentido = indice === 0 ? -1 : 1
        folha.style.transform = `translateX(${sentido * aberta * FORA}%) rotate(${sentido * aberta * GIRO}deg)`
      })
      // Só anda de novo na próxima rolagem.
      return false
    })
    const aoRolar = () => {
      rolagem = janela.scrollY / caminho
      acordar()
    }
    const medir = () => {
      caminho = Math.max(1, inicio.offsetHeight - janela.innerHeight)
      aoRolar()
    }
    const observador = new janela.IntersectionObserver(([entrada]) => {
      if (entrada?.isIntersecting) {
        elemento.dataset.aVista = ''
        janela.addEventListener('scroll', aoRolar, { passive: true })
        aoRolar()
      } else {
        delete elemento.dataset.aVista
        janela.removeEventListener('scroll', aoRolar)
      }
    })
    medir()
    observador.observe(inicio)
    janela.addEventListener('resize', medir)
    return () => {
      parar()
      observador.disconnect()
      janela.removeEventListener('scroll', aoRolar)
      janela.removeEventListener('resize', medir)
      delete elemento.dataset.aVista
      for (const folha of folhas) folha.style.transform = ''
    }
  }, [cheio])

  return (
    <div ref={camada} className="folhas" aria-hidden="true">
      {FOLHAS.map(({ lado, deitada, emPe }) => (
        <picture key={lado} className={`folha ${lado}`}>
          <source media={EM_PE} srcSet={emPe} />
          <img src={deitada} alt="" width={900} height={1016} decoding="sync" />
        </picture>
      ))}
    </div>
  )
}
