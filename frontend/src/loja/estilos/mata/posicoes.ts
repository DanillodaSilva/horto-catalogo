import type { ProdutoPublico } from '../../../api/tipos'
import { opcoesDaSecao } from '../../comum/secoes'

export const LUZES = [
  { valor: 'SOMBRA', rotulo: 'Quase nada de luz' },
  { valor: 'CLARO', rotulo: 'Claro, mas sem sol' },
  { valor: 'MANHA', rotulo: 'Sol de manhã' },
  { valor: 'PLENO', rotulo: 'Sol o dia todo' },
] as const

/** Claro, mas sem sol: onde o controle começa. */
export const INICIAL = 1
const PLANTAS = 3

export interface Posicao {
  /** De 0 a 3. */
  lugar: number
  plantas: ProdutoPublico[]
}

/** Só as posições com planta à venda, cada uma com as 3 mais novas. Menos de duas: vazio. */
export function posicoesDaLoja(produtos: readonly ProdutoPublico[]): Posicao[] {
  return opcoesDaSecao(produtos, 'LUZ').map(({ valor, produtos: plantas }) => ({
    lugar: LUZES.findIndex((luz) => luz.valor === valor),
    plantas: plantas.slice(0, PLANTAS),
  }))
}

/** A posição existente mais perto. No empate, a mais escura. */
export function maisPerto(lugares: readonly number[], pedido: number): number {
  return lugares.reduce(
    (melhor, lugar) => (Math.abs(lugar - pedido) < Math.abs(melhor - pedido) ? lugar : melhor),
    lugares[0] ?? pedido,
  )
}

/** Para onde o controle vai: pula as posições sem planta no sentido em que a pessoa moveu. */
export function andar(lugares: readonly number[], de: number, para: number): number {
  const adiante =
    para > de ? lugares.find((lugar) => lugar >= para) : lugares.findLast((lugar) => lugar <= para)
  return adiante ?? (para > de ? lugares.at(-1) : lugares[0]) ?? de
}
