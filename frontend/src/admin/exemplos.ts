import type { Categoria, ProdutoPublico } from '../api/tipos'

/** Só para a prévia de um horto sem produtos. Sem foto: a de outra loja não abriria aqui. */
export const PRODUTOS_DE_EXEMPLO: readonly ProdutoPublico[] = (
  [
    ['Rosas com mosquitinho', 'BUQUES', 18900],
    ['Peônias com eucalipto', 'BUQUES', 21900],
    ['Girassóis na lata', 'ARRANJOS', 9900],
    ['Arranjo lilás', 'ARRANJOS', 13900],
    ['Orquídea no vaso branco', 'PLANTAS', 8500],
    ['Par de vasos claros', 'VASOS', 7900],
  ] satisfies [string, Categoria, number][]
).map(([nome, categoria, precoCentavos], indice) => ({
  id: indice + 1,
  nome,
  categoria,
  precoCentavos,
  descricao: null,
  tamanho: null,
  cuidados: null,
  fotoId: null,
  emFalta: false,
  ocasioes: [],
  luz: [],
  cor: null,
}))
