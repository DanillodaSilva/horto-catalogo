import { useSyncExternalStore } from 'react'

const ROLOU_PX = 80
/** Entre soltar o dedo e o clique chegar, a lista ainda não pode andar. */
const DEPOIS_DO_TOQUE_MS = 600

let apertada = false

function acompanhar(aoMudar: () => void) {
  let espera: ReturnType<typeof setTimeout> | undefined
  const apertar = () => {
    clearTimeout(espera)
    apertada = true
    aoMudar()
  }
  const soltar = () => {
    clearTimeout(espera)
    espera = setTimeout(() => {
      apertada = false
      aoMudar()
    }, DEPOIS_DO_TOQUE_MS)
  }
  // Entre um foco e outro, nada está focado: olha só depois.
  const focar = () => void setTimeout(aoMudar)
  const eventos = [
    ['scroll', aoMudar],
    ['pointerdown', apertar],
    ['pointerup', soltar],
    ['pointercancel', soltar],
    ['focusin', focar],
    ['focusout', focar],
  ] as const
  for (const [tipo, ouvinte] of eventos) window.addEventListener(tipo, ouvinte, { passive: true })
  return () => {
    clearTimeout(espera)
    apertada = false
    for (const [tipo, ouvinte] of eventos) window.removeEventListener(tipo, ouvinte)
  }
}

function estaOcupada() {
  return apertada || window.scrollY > ROLOU_PX || !!document.activeElement?.closest('.g-pedido')
}

/** A pessoa rolou, está no meio de um toque ou dentro de um cartão: a lista não muda sozinha. */
export function useOcupada() {
  return useSyncExternalStore(acompanhar, estaOcupada)
}
