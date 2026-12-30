import type { Movimento } from '../../vivo/modoLeve'
import { registrar } from '../../vivo/ritmo'

const GRAUS = 9
const GRAUS_POR_PX = 0.22
const QUADRO_MS = 1000 / 60
const PAUSA_MS = 70
/** Quanto do fio já se vê antes de rolar. */
const FIO_NO_COMECO = 0.18

/** Inclinação de cada flor: a segunda e a terceira de cada três balançam menos 20% e 40%. */
export function inclinacao(pxPorQuadro: number, indice: number) {
  const graus = Math.max(-GRAUS, Math.min(GRAUS, pxPorQuadro * GRAUS_POR_PX))
  return graus * (1 - (indice % 3) * 0.2)
}

export function ondeEsta(posicao: number, sobra: number) {
  if (sobra <= 1) return 'tudo'
  if (posicao <= 1) return 'comeco'
  return posicao >= sobra - 1 ? 'fim' : 'meio'
}

/** O fio cresce com a rolagem e as flores balançam pela velocidade. Devolve como soltar tudo. */
export function pendurar({
  trilho,
  fio,
  pecas,
  movimento,
  aoMudarDePonta,
}: {
  trilho: HTMLElement
  fio: HTMLElement
  pecas: readonly HTMLElement[]
  movimento: Movimento
  aoMudarDePonta(ponta: string): void
}) {
  const janela = trilho.ownerDocument.defaultView
  let sobra = 0
  let posicao = 0
  let anterior = 0
  let quieto = 0

  function inclinar(pxPorQuadro: number) {
    if (movimento !== 'cheio') return
    pecas.forEach((peca, indice) => {
      peca.style.transform = pxPorQuadro ? `rotate(${inclinacao(pxPorQuadro, indice)}deg)` : ''
    })
  }

  const ritmo = registrar((dt) => {
    const andou = posicao - anterior
    anterior = posicao
    if (andou) {
      quieto = 0
      esticar()
      inclinar((andou * QUADRO_MS) / Math.max(dt, 1))
    } else quieto += dt
    if (quieto < PAUSA_MS) return true
    inclinar(0)
    return false
  })

  function esticar() {
    const parte = sobra > 1 ? Math.min(1, FIO_NO_COMECO + posicao / sobra) : 1
    fio.style.transform = `scaleX(${parte})`
  }

  function aoRolar() {
    posicao = trilho.scrollLeft
    aoMudarDePonta(ondeEsta(posicao, sobra))
    if (movimento === 'parado') return
    quieto = 0
    ritmo.acordar()
  }

  function medir() {
    sobra = trilho.scrollWidth - trilho.clientWidth
    posicao = anterior = trilho.scrollLeft
    aoMudarDePonta(ondeEsta(posicao, sobra))
    // Sem movimento, o fio fica inteiro.
    if (movimento !== 'parado') esticar()
  }

  medir()
  trilho.addEventListener('scroll', aoRolar, { passive: true })
  const observador = janela?.ResizeObserver ? new janela.ResizeObserver(medir) : null
  observador?.observe(trilho)
  return () => {
    ritmo.parar()
    observador?.disconnect()
    trilho.removeEventListener('scroll', aoRolar)
    fio.style.transform = ''
    pecas.forEach((peca) => (peca.style.transform = ''))
  }
}
