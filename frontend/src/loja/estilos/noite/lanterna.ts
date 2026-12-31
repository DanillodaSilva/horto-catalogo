import type { Movimento } from '../../vivo/modoLeve'
import { registrar } from '../../vivo/ritmo'

const COMECO = [0.62, 0.36] as const
/** Sem toque por este tempo, a luz passeia sozinha. */
const DESCANSO_MS = 2600
/** Parte da distância que fica para o próximo quadro de 60 por segundo. */
const SOBRA_POR_QUADRO = 0.89
const QUADRO_MS = 1000 / 60
const PERTO = 0.0005

export interface Lanterna {
  /** Posição de 0 a 1 na primeira tela, e o instante do toque. */
  mirar(x: number, y: number, instante: number): void
  parar(): void
}

export function passeio(agora: number): [number, number] {
  return [0.5 + Math.sin(agora / 2300) * 0.36, 0.36 + Math.sin(agora / 1500) * 0.24]
}

/** Move uma camada já pintada, com o dobro do tamanho da primeira tela, só por transform. */
export function criarLanterna(
  area: HTMLElement,
  luz: HTMLElement,
  movimento: Movimento,
): Lanterna {
  let [x, y]: readonly [number, number] = COMECO
  let [alvoX, alvoY]: readonly [number, number] = COMECO
  let ultimoToque = -DESCANSO_MS
  let aVista = true

  // A porcentagem é da própria camada: metade dela é a primeira tela inteira.
  const iluminar = () => {
    luz.style.transform = `translate3d(${x * 50}%, ${y * 50}%, 0px)`
  }

  const ritmo = registrar((dt, agora) => {
    const passeia = movimento === 'cheio' && agora - ultimoToque > DESCANSO_MS
    if (passeia) [alvoX, alvoY] = passeio(agora)
    const parte = 1 - SOBRA_POR_QUADRO ** (dt / QUADRO_MS)
    x += (alvoX - x) * parte
    y += (alvoY - y) * parte
    iluminar()
    const andando = movimento === 'cheio' || Math.hypot(alvoX - x, alvoY - y) > PERTO
    const segue = aVista && andando
    luz.style.willChange = segue ? 'transform' : ''
    return segue
  })

  iluminar()
  if (movimento === 'cheio') ritmo.acordar()

  const janela = area.ownerDocument.defaultView
  const observador = janela?.IntersectionObserver
    ? new janela.IntersectionObserver(([entrada]) => {
        aVista = entrada?.isIntersecting ?? true
        if (aVista && movimento === 'cheio') ritmo.acordar()
      })
    : null
  observador?.observe(area)

  return {
    mirar(novoX, novoY, instante) {
      alvoX = Math.max(0, Math.min(1, novoX))
      alvoY = Math.max(0, Math.min(1, novoY))
      ultimoToque = instante
      if (movimento !== 'parado') return ritmo.acordar()
      x = alvoX
      y = alvoY
      iluminar()
    },
    parar() {
      ritmo.parar()
      observador?.disconnect()
      luz.style.willChange = ''
    },
  }
}
