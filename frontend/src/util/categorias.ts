import type { Categoria } from '../api/tipos'

/** Na ordem dos chips e do seletor. */
export const CATEGORIAS: readonly { valor: Categoria; rotulo: string }[] = [
  { valor: 'BUQUES', rotulo: 'Buquês' },
  { valor: 'ARRANJOS', rotulo: 'Arranjos' },
  { valor: 'PLANTAS', rotulo: 'Plantas' },
  { valor: 'VASOS', rotulo: 'Vasos' },
]

export function nomeDaCategoria(categoria: Categoria) {
  return CATEGORIAS.find(({ valor }) => valor === categoria)?.rotulo ?? ''
}
