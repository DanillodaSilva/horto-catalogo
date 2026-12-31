import type { Letra } from '../api/tipos'

interface DadosDaLetra {
  nome: string
  /** Peso dos títulos e o da marca e do h1. */
  pesos: readonly [titulo: number, marca: number]
  carregar: () => Promise<unknown>
}

/**
 * O nome é também o da família no CSS. Na ordem do seletor do editor.
 * Cada uma só é baixada na loja que a usa ou no editor de visual.
 */
export const LETRAS: Record<Letra, DadosDaLetra> = {
  GILDA: {
    nome: 'Gilda Display',
    pesos: [400, 400],
    carregar: () => import('@fontsource/gilda-display/latin-400.css'),
  },
  CORMORANT: {
    nome: 'Cormorant Infant',
    pesos: [500, 500],
    carregar: () => import('@fontsource/cormorant-infant/latin-500.css'),
  },
  BELLOTA: {
    nome: 'Bellota',
    pesos: [400, 400],
    carregar: () => import('@fontsource/bellota/latin-400.css'),
  },
  ITALIANA: {
    nome: 'Italiana',
    pesos: [400, 400],
    carregar: () => import('@fontsource/italiana/latin-400.css'),
  },
  QUICKSAND: {
    nome: 'Quicksand',
    pesos: [600, 700],
    carregar: () =>
      Promise.all([
        import('@fontsource/quicksand/latin-500.css'),
        import('@fontsource/quicksand/latin-600.css'),
        import('@fontsource/quicksand/latin-700.css'),
      ]),
  },
  POIRET: {
    nome: 'Poiret One',
    pesos: [400, 400],
    carregar: () => import('@fontsource/poiret-one/latin-400.css'),
  },
  TILTNEON: {
    nome: 'Tilt Neon',
    pesos: [400, 400],
    carregar: () => import('@fontsource/tilt-neon/latin-400.css'),
  },
  SHRIKHAND: {
    nome: 'Shrikhand',
    pesos: [400, 400],
    carregar: () => import('@fontsource/shrikhand/latin-400.css'),
  },
}

/** Sem a letra, a página segue com a de reserva: a falha não interrompe nada. */
export function carregarLetra(letra: Letra): Promise<void> {
  return LETRAS[letra].carregar().then(
    () => undefined,
    () => undefined,
  )
}

/** Resolve com a letra pronta para desenhar. Pede já: o navegador esperaria o primeiro título. */
export async function esperarLetra(letra: Letra) {
  await carregarLetra(letra)
  const { nome, pesos } = LETRAS[letra]
  await document.fonts?.load(`${pesos[1]} 40px "${nome}"`)
}
