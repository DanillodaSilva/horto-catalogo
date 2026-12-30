/** O segundo toque de um toque duplo cai no que estava atrás da janela que acabou de fechar. */
const TOQUE_DUPLO_MS = 350
let fechouEm = -TOQUE_DUPLO_MS

/** No toque, e não no evento `close`, que chega depois do segundo toque. */
export function marcarFechamento() {
  fechouEm = performance.now()
}

export function acabouDeFechar() {
  return performance.now() - fechouEm < TOQUE_DUPLO_MS
}
