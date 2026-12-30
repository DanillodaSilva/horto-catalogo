import { aoMudarMovimento, contarQuadro, esquecerQuadros, movimentoAgora } from './modoLeve'

/**
 * Um passo da animação. Devolve `false` quando não tem mais o que mover: dorme até acordar().
 * Só escreve transform e opacity; medidas da página se leem fora daqui.
 */
export type Passo = (dtMs: number, agora: number) => boolean

const DT_MAXIMO_MS = 50

const ativos = new Set<Passo>()
let quadro = 0
let ultimo = 0

function andar(agora: number) {
  quadro = 0
  const dt = Math.max(0, agora - ultimo)
  ultimo = agora
  contarQuadro(dt)
  for (const passo of [...ativos]) {
    if (!passo(Math.min(dt, DT_MAXIMO_MS), agora)) ativos.delete(passo)
  }
  seguir()
}

function seguir() {
  const pode = ativos.size > 0 && !document.hidden && movimentoAgora() !== 'parado'
  if (pode && !quadro) quadro = requestAnimationFrame(andar)
  else if (!pode) {
    if (quadro) cancelAnimationFrame(quadro)
    quadro = 0
    esquecerQuadros()
  }
}

function retomar() {
  if (!quadro) ultimo = performance.now()
  seguir()
}

document.addEventListener('visibilitychange', retomar)
aoMudarMovimento(retomar)

/** O único requestAnimationFrame da página. Nasce dormindo. */
export function registrar(passo: Passo): { acordar(): void; parar(): void } {
  // Uma função nova por registro: parar um não para outro que use o mesmo passo.
  const meu: Passo = (dt, agora) => passo(dt, agora)
  return {
    acordar() {
      if (ativos.has(meu)) return
      ativos.add(meu)
      retomar()
    },
    parar() {
      ativos.delete(meu)
      seguir()
    },
  }
}
