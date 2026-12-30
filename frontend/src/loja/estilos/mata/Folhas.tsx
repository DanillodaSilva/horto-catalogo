import { useEffect, useRef } from 'react'
import { preload } from 'react-dom'
import { useMovimento } from '../../vivo/modoLeve'
import { registrar } from '../../vivo/ritmo'
import direitaEmPe from './folha-direita-em-pe.webp'
import direita from './folha-direita.webp'
import esquerdaEmPe from './folha-esquerda-em-pe.webp'
import esquerda from './folha-esquerda.webp'

/** Nem no alto da página elas fecham de vez: a foto aparece entre as duas. */
const ABERTURA_MINIMA = 0.24
const FORA = 88
const GIRO = 9

const FOLHAS = [
  { lado: 'esquerda', deitada: esquerda, emPe: esquerdaEmPe },
  { lado: 'direita', deitada: direita, emPe: direitaEmPe },
]

export const EM_PE = '(max-aspect-ratio: 4/5)'
// Pedidas junto com o estilo: são a maior imagem da primeira tela, e a página ainda vai ser montada.
for (const { deitada, emPe } of FOLHAS) {
  preload(emPe, { as: 'image', media: EM_PE })
  preload(deitada, { as: 'image', media: `not all and ${EM_PE}` })
}

/** Duas samambaias que se abrem com a rolagem da primeira tela. */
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
          <img src={deitada} alt="" width={900} height={1016} decoding="async" />
        </picture>
      ))}
    </div>
  )
}
