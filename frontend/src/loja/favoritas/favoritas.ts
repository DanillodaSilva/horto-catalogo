import type { ProdutoPublico } from '../../api/tipos'
import { comAlvo, gravar, ler } from '../../util/armazenamento'
import { aoMudarEmOutraAba, criarDeposito } from '../comum/deposito'
import { useLoja } from '../comum/useLoja'

const CHAVE = 'favoritas:v1'
export const LIMITE_DE_FAVORITAS = 100

export function lerFavoritas(texto: string | null): number[] {
  try {
    const lidas: unknown = JSON.parse(texto ?? '[]')
    if (!Array.isArray(lidas)) return []
    const ids = lidas.filter((id): id is number => Number.isInteger(id) && id > 0)
    return [...new Set(ids)].slice(0, LIMITE_DE_FAVORITAS)
  } catch {
    return []
  }
}

const NENHUMA: readonly number[] = []
const favoritas = criarDeposito<readonly number[]>(lerFavoritas(ler('local', CHAVE)))
aoMudarEmOutraAba(comAlvo(CHAVE), () => favoritas.trocar(lerFavoritas(ler('local', CHAVE))))

function trocar(ids: readonly number[]) {
  favoritas.trocar(ids)
  gravar('local', CHAVE, JSON.stringify(ids))
}

export type ResultadoDeAlternar = 'marcou' | 'desmarcou' | 'cheia'

function alternar(id: number): ResultadoDeAlternar {
  const ids = favoritas.agora()
  if (ids.includes(id)) {
    trocar(ids.filter((outra) => outra !== id))
    return 'desmarcou'
  }
  if (ids.length >= LIMITE_DE_FAVORITAS) return 'cheia'
  trocar([...ids, id])
  return 'marcou'
}

/** Em falta continua guardado; só sai o que não existe mais. */
export function semExcluidas(ids: readonly number[], produtos: readonly ProdutoPublico[]) {
  return ids.filter((id) => produtos.some((produto) => produto.id === id))
}

/** Só com a loja já carregada: antes disso, todas pareceriam excluídas. */
export function acertarFavoritas(produtos: readonly ProdutoPublico[]) {
  const vivas = semExcluidas(favoritas.agora(), produtos)
  if (vivas.length !== favoritas.agora().length) trocar(vivas)
}

export function useFavoritas() {
  const { previa } = useLoja()
  const guardadas = favoritas.useValor()
  const ids = previa ? NENHUMA : guardadas
  return { ids, tem: (id: number) => ids.includes(id), alternar }
}
