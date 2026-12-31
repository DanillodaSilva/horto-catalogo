import type { ProdutoPublico } from '../../../api/tipos'

export const PETALAS = 8
const GRAUS = 360 / PETALAS

/** A próxima pétala: nunca a mesma, nem outra com o mesmo produto. `acaso` vai de 0 a 1. */
export function sortear(
  roda: readonly ProdutoPublico[],
  atual: number,
  acaso: number = Math.random(),
): number {
  const outras = roda.flatMap(({ id }, indice) => (id === roda[atual]?.id ? [] : [indice]))
  return outras[Math.min(outras.length - 1, Math.floor(acaso * outras.length))] ?? atual
}

/** Quanto a roda precisa estar girada para a pétala parar no alto, depois das voltas inteiras. */
export function giroAte(giro: number, petala: number, voltas: number): number {
  const falta = (((-petala * GRAUS - giro) % 360) + 360) % 360
  return giro + voltas * 360 + falta
}

/** A pétala que está debaixo da seta. */
export function petalaNoAlto(giro: number): number {
  return (((Math.round(-giro / GRAUS) % PETALAS) + PETALAS) % PETALAS)
}
