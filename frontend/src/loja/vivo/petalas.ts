import type { FormaDaPetala } from '../comum/contrato'
import { parDeCores } from './cor'
import { registrar } from './ritmo'

export interface ConfigDasPetalas {
  /** "#claro/#escuro" ou uma cor só. Manter a mesma lista entre renderizações. */
  cores: readonly string[]
  forma: FormaDaPetala
  /** Cena de compra: cai uma leva só, com teto menor. */
  cena: boolean
}

interface Petala {
  viva: boolean
  deFundo: boolean
  x: number
  y: number
  vx: number
  vy: number
  tamanho: number
  angulo: number
  giro: number
  balanco: number
  alfa: number
  espera: number
  cor: number
}

const LARGURA_DO_CELULAR = 760
const DENSIDADE_MAXIMA = 1.5
/** Lado do desenho pronto. A pétala ocupa de 8 a 23 de "raio". */
const LADO = 64
const RAIO = 24

function sortear(de: number, ate: number) {
  return de + Math.random() * (ate - de)
}

/** Cada cor é pintada uma vez; no laço só se copia a imagem, sem refazer degradê. */
function pintar(documento: Document, cor: string, forma: FormaDaPetala) {
  const desenho = documento.createElement('canvas')
  desenho.width = desenho.height = LADO
  const c = desenho.getContext('2d')
  if (!c) return desenho
  const [clara, escura] = parDeCores(cor)
  const r = RAIO
  c.translate(LADO / 2, LADO / 2)
  if (forma === 'brilho') {
    const luz = c.createRadialGradient(0, 0, 0, 0, 0, r)
    luz.addColorStop(0, clara)
    luz.addColorStop(0.35, escura)
    luz.addColorStop(1, 'transparent')
    c.fillStyle = luz
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.fill()
    return desenho
  }
  const degrade = c.createLinearGradient(0, -r, 0, r)
  degrade.addColorStop(0, clara)
  degrade.addColorStop(1, escura)
  c.fillStyle = degrade
  c.beginPath()
  c.moveTo(0, r)
  if (forma === 'folha') {
    c.bezierCurveTo(-r * 0.75, r * 0.3, -r * 0.6, -r * 0.6, 0, -r * 1.25)
    c.bezierCurveTo(r * 0.6, -r * 0.6, r * 0.75, r * 0.3, 0, r)
  } else {
    c.bezierCurveTo(-r * 1.1, r * 0.35, -r * 0.95, -r * 0.85, -r * 0.18, -r * 0.95)
    c.quadraticCurveTo(0, -r * 0.72, r * 0.2, -r * 0.95)
    c.bezierCurveTo(r * 0.95, -r * 0.85, r * 1.1, r * 0.35, 0, r)
  }
  c.fill()
  return desenho
}

/** Nulo se o navegador não der o canvas. */
export function criarPetalas(tela: HTMLCanvasElement, { cores, forma, cena }: ConfigDasPetalas) {
  const janela = tela.ownerDocument.defaultView
  const c = tela.getContext('2d')
  if (!janela || !c) return null
  let fundo = false
  const desenhos = cores.map((cor) => pintar(tela.ownerDocument, cor, forma))
  // Lista de tamanho fixo: acima do limite, a pétala mais antiga é reaproveitada.
  const petalas: Petala[] = []
  let largura = 0
  let altura = 0
  let limite = 0
  let deFundo = 0
  let densidade = 1
  let proxima = 0
  let vento = 0
  let inicioAVista = false

  const medir = () => {
    largura = janela.innerWidth
    altura = janela.innerHeight
    const celular = largura < LARGURA_DO_CELULAR
    limite = cena ? (celular ? 16 : 32) : celular ? 24 : 60
    deFundo = celular ? 12 : 26
    densidade = Math.min(janela.devicePixelRatio || 1, DENSIDADE_MAXIMA)
    tela.width = Math.round(largura * densidade)
    tela.height = Math.round(altura * densidade)
    petalas.length = Math.min(petalas.length, limite)
  }

  function por(nova: Omit<Petala, 'viva' | 'angulo' | 'balanco' | 'cor'>) {
    let lugar = petalas.findIndex(({ viva }) => !viva)
    if (lugar < 0 && petalas.length < limite) lugar = petalas.length
    if (lugar < 0) {
      // As de fundo saem antes das de um estouro que acabou de acontecer.
      lugar = petalas.findIndex((petala) => petala.deFundo)
      if (lugar < 0) lugar = proxima++ % limite
    }
    petalas[lugar] = {
      ...nova,
      viva: true,
      angulo: sortear(0, 6.3),
      balanco: sortear(0, 6.3),
      cor: Math.floor(Math.random() * desenhos.length),
    }
  }

  function porNoAlto(espera = 0) {
    por({
      deFundo: true,
      x: sortear(0, largura * 1.1),
      y: cena ? -40 : -40 - Math.random() * altura * 0.7,
      vx: sortear(-30, -8),
      vy: cena ? sortear(altura / 5.2, altura / 2.6) : sortear(32, 78),
      tamanho: sortear(8, 23),
      giro: sortear(-0.8, 0.8),
      alfa: 1,
      espera,
    })
  }

  const ritmo = registrar((dtMs) => {
    const dt = dtMs / 1000
    const chove = fundo && inicioAVista && !cena
    vento *= 0.96
    let vivas = 0
    let caindo = 0
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, tela.width, tela.height)
    for (const petala of petalas) {
      if (!petala.viva) continue
      if (petala.espera > 0) {
        petala.espera -= dtMs
        vivas++
        continue
      }
      petala.balanco += dt * 2
      petala.angulo += petala.giro * dt
      if (petala.deFundo) {
        if (!chove && !cena) petala.alfa -= dt * 2
      } else {
        petala.vy = Math.min(150, petala.vy + 520 * dt)
        petala.vx *= 0.985
        petala.alfa -= dt * 0.9
      }
      petala.x += (petala.vx + vento + Math.sin(petala.balanco) * 22) * dt
      petala.y += petala.vy * dt
      if (petala.y > altura + 40 || petala.x < -60 || petala.alfa <= 0) {
        petala.viva = false
        continue
      }
      vivas++
      if (petala.deFundo) caindo++
      const escala = (petala.tamanho / RAIO) * densidade
      const cosseno = Math.cos(petala.angulo) * escala
      const seno = Math.sin(petala.angulo) * escala
      // A pétala vira de lado enquanto cai.
      const dobra = 0.45 + 0.55 * Math.abs(Math.cos(petala.balanco * 0.7))
      c.setTransform(
        cosseno,
        seno,
        -seno * dobra,
        cosseno * dobra,
        petala.x * densidade,
        petala.y * densidade,
      )
      c.globalAlpha = Math.min(0.94, petala.alfa)
      const desenho = desenhos[petala.cor]
      if (desenho) c.drawImage(desenho, -LADO / 2, -LADO / 2)
    }
    if (chove && caindo < deFundo && vivas < limite) {
      porNoAlto()
      vivas++
    }
    return vivas > 0
  })

  medir()
  if (cena) for (let i = 0; i < limite; i++) porNoAlto(sortear(1700, 3200))
  ritmo.acordar()
  function chuva(x: number, y: number, quantidade: number) {
    for (let i = 0; i < Math.min(quantidade, limite); i++) {
      const angulo = sortear(0, 6.3)
      const forca = sortear(90, 350)
      por({
        deFundo: false,
        x,
        y,
        vx: Math.cos(angulo) * forca,
        vy: Math.sin(angulo) * forca - 170,
        tamanho: sortear(6, 16),
        giro: sortear(-0.8, 0.8),
        alfa: 1.7,
        espera: 0,
      })
    }
    ritmo.acordar()
  }

  let mouseX = 0
  function soprar(evento: PointerEvent) {
    if (evento.pointerType !== 'mouse') return
    vento = Math.max(-160, Math.min(160, vento + (evento.clientX - mouseX) * 0.35))
    mouseX = evento.clientX
  }
  const inicio = cena ? null : tela.ownerDocument.querySelector('[data-inicio]')
  const observador = inicio
    ? new IntersectionObserver(([entrada]) => {
        inicioAVista = entrada?.isIntersecting ?? false
        ritmo.acordar()
      })
    : null
  if (inicio) observador?.observe(inicio)
  janela.addEventListener('resize', medir)
  janela.addEventListener('pointermove', soprar, { passive: true })

  return {
    chuva,
    /** Chuva contínua, que só cai com a primeira tela à vista. */
    choverFundo(chover: boolean) {
      fundo = chover
      ritmo.acordar()
    },
    parar() {
      ritmo.parar()
      observador?.disconnect()
      janela.removeEventListener('resize', medir)
      janela.removeEventListener('pointermove', soprar)
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, tela.width, tela.height)
    },
  }
}
