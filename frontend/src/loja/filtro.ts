import type {
  Categoria,
  ClubePublico,
  DiaSemana,
  LojaPublica,
  ProdutoPublico,
  Visual,
} from '../api/tipos'
import { CATEGORIAS } from '../util/categorias'
import { normalizar } from '../util/texto'

/** O que a página da loja precisa. Serve para a LojaPublica e para o horto do admin. */
export interface LojaDaPagina {
  nome: string
  cidade: string | null
  whatsapp: string
  diasSemana: readonly DiaSemana[]
  visual: Visual
  produtos: readonly ProdutoPublico[]
  clube: ClubePublico | null
}

export function paraPagina(loja: LojaPublica): LojaDaPagina {
  const { nome, cidade, whatsapp, visual, produtos, clube } = loja
  return { nome, cidade, whatsapp, visual, produtos, clube, diasSemana: loja.datas.diasSemana }
}

export interface Filtro {
  busca: string
  categoria: Categoria | 'TUDO'
}

export const SEM_FILTRO: Filtro = { busca: '', categoria: 'TUDO' }

export function categoriasComProduto(produtos: readonly ProdutoPublico[]) {
  return CATEGORIAS.filter(({ valor }) => produtos.some(({ categoria }) => categoria === valor))
}

/** A busca ignora acento e maiúscula e vale junto com a categoria. */
export function filtrar(produtos: readonly ProdutoPublico[], { busca, categoria }: Filtro) {
  const termo = normalizar(busca)
  // Se o último produto da categoria saiu do catálogo, o chip some: volta a mostrar tudo.
  const existe = produtos.some((produto) => produto.categoria === categoria)
  return produtos.filter(
    (produto) =>
      (!existe || produto.categoria === categoria) && normalizar(produto.nome).includes(termo),
  )
}
