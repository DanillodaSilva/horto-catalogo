import type { Categoria, Modelo, ProdutoPublico } from '../api/tipos'

/** Nome e frase das miniaturas da escolha de estilo. A frase é a que a loja nova recebe. */
export const LOJA_DE_EXEMPLO: Record<Modelo, { nome: string; frase: string }> = {
  PETALA: { nome: 'Ateliê Pétala', frase: 'Dê flores que ninguém esquece' },
  MATA: { nome: 'Horto do Vale', frase: 'Traga o mato para casa' },
  CORES: { nome: 'Flor de Exemplo', frase: 'Que cor tem o seu dia?' },
  TRACO: { nome: 'Linha & Caule', frase: 'Pouca flor, muito gesto' },
  NOITE: { nome: 'Jasmim da Noite', frase: 'Flores para depois do sol' },
  RODA: { nome: 'Dona Gira', frase: 'Gira a flor, sai um buquê' },
}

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
