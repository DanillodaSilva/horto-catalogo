import direitaEmPe from './folha-direita-em-pe.webp'
import direita from './folha-direita.webp'
import esquerdaEmPe from './folha-esquerda-em-pe.webp'
import esquerda from './folha-esquerda.webp'

/** Tela em pé usa o recorte estreito. Vale para as duas pontas: o <source> e o que main.tsx adianta. */
export const EM_PE = '(max-aspect-ratio: 4/5)'

export const FOLHAS = [
  { lado: 'esquerda', deitada: esquerda, emPe: esquerdaEmPe },
  { lado: 'direita', deitada: direita, emPe: direitaEmPe },
] as const

/** São a maior imagem da primeira tela. Só as que ela vai usar: com as outras, desceriam em dobro. */
export function folhasDaTela(emPe: boolean) {
  return FOLHAS.map((folha) => (emPe ? folha.emPe : folha.deitada))
}
