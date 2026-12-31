import { useEffect, useState } from 'react'
import type { Visual } from '../api/tipos'
import { esperarLetra } from '../tema/letras'

const ESPERA_MAXIMA_MS = 800

function capaChegou() {
  const capa = document.querySelector<HTMLImageElement>('[data-capa] img')
  if (!capa || capa.complete) return
  return new Promise((resolver) => {
    capa.addEventListener('load', resolver, { once: true })
    capa.addEventListener('error', resolver, { once: true })
  })
}

/** A letra e a capa estão na tela, ou já se esperou o bastante: a abertura pode começar. */
export function usePronta(visual: Visual) {
  const [pronta, setPronta] = useState(false)
  useEffect(() => {
    if (pronta) return
    let vale = true
    const abrir = () => {
      if (vale) setPronta(true)
    }
    const espera = setTimeout(abrir, ESPERA_MAXIMA_MS)
    void Promise.allSettled([esperarLetra(visual.letra), capaChegou()]).then(abrir)
    return () => {
      vale = false
      clearTimeout(espera)
    }
  }, [visual, pronta])
  return pronta
}
