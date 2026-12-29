import type { Letra } from '../api/tipos'

interface DadosDaLetra {
  nome: string
  carregar: () => Promise<unknown>
}

/** O nome é também o da família no CSS. Na ordem do seletor do editor. */
export const LETRAS: Record<Letra, DadosDaLetra> = {
  GILDA: {
    nome: 'Gilda Display',
    carregar: () => import('@fontsource/gilda-display/latin-400.css'),
  },
  CORMORANT: {
    nome: 'Cormorant Infant',
    carregar: () => import('@fontsource/cormorant-infant/latin-500.css'),
  },
  BELLOTA: { nome: 'Bellota', carregar: () => import('@fontsource/bellota/latin-400.css') },
  ITALIANA: { nome: 'Italiana', carregar: () => import('@fontsource/italiana/latin-400.css') },
  QUICKSAND: { nome: 'Quicksand', carregar: () => import('@fontsource/quicksand/latin-500.css') },
}

/** Sem a letra, a página segue com a de reserva: a falha não interrompe nada. */
export function carregarLetra(letra: Letra) {
  LETRAS[letra].carregar().catch(() => undefined)
}
