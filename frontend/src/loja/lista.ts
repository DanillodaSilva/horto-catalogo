import type { Modalidade, ProdutoPublico } from '../api/tipos'

export const MAXIMO_DE_PRODUTOS = 20
export const MAXIMO_DE_UNIDADES = 20
const VALIDADE_MS = 7 * 24 * 60 * 60_000

export interface ItemDaLista {
  produtoId: number
  nome: string
  /** O preço de quando entrou na lista. Se o catálogo mudar, a tela mostra os dois. */
  precoVistoCentavos: number
  fotoId: string | null
  quantidade: number
}

export interface ListaGuardada {
  salvaEm: number
  chave: string
  itens: ItemDaLista[]
  /** Último envio sem resposta: repetir com a mesma chave só vale para a mesma data e modalidade. */
  envio: { data: string; modalidade: Modalidade } | null
}

export function novaChave(): string {
  // randomUUID só existe em HTTPS e localhost. No celular, por IP, monta a versão 4 à mão.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

export function listaCom(itens: ItemDaLista[], agora = Date.now()): ListaGuardada {
  return { salvaEm: agora, chave: novaChave(), itens, envio: null }
}

function itemValido(item: unknown): item is ItemDaLista {
  if (typeof item !== 'object' || item === null) return false
  const { produtoId, nome, precoVistoCentavos, fotoId, quantidade } = item as Partial<ItemDaLista>
  return (
    Number.isInteger(produtoId) &&
    typeof nome === 'string' &&
    Number.isInteger(precoVistoCentavos) &&
    (fotoId === null || typeof fotoId === 'string') &&
    Number.isInteger(quantidade) &&
    Number(quantidade) >= 1 &&
    Number(quantidade) <= MAXIMO_DE_UNIDADES
  )
}

/** Lê o que está no navegador. Vencida (7 dias), estragada ou ausente: lista vazia. */
export function lerLista(texto: string | null, agora = Date.now()): ListaGuardada {
  try {
    const lida = JSON.parse(texto ?? 'null') as ListaGuardada | null
    if (!lida || !(agora - lida.salvaEm <= VALIDADE_MS) || typeof lida.chave !== 'string') {
      return listaCom([], agora)
    }
    const itens = lida.itens.filter(itemValido).slice(0, MAXIMO_DE_PRODUTOS)
    return { salvaEm: lida.salvaEm, chave: lida.chave, itens, envio: lida.envio ?? null }
  } catch {
    return listaCom([], agora)
  }
}

export type ResultadoDeColocar = 'colocado' | 'maximo' | 'cheia'

/** Soma ao que já existe, até 20 unidades e 20 produtos diferentes. */
export function colocar(
  itens: ItemDaLista[],
  produto: ProdutoPublico,
  quantidade: number,
): { itens: ItemDaLista[]; resultado: ResultadoDeColocar } {
  const atual = itens.find((item) => item.produtoId === produto.id)
  if (!atual) {
    if (itens.length >= MAXIMO_DE_PRODUTOS) return { itens, resultado: 'cheia' }
    const { id, nome, precoCentavos, fotoId } = produto
    const novo = { produtoId: id, nome, precoVistoCentavos: precoCentavos, fotoId, quantidade }
    return { itens: [...itens, novo], resultado: 'colocado' }
  }
  const soma = atual.quantidade + quantidade
  return {
    itens: mudarQuantidade(itens, produto.id, Math.min(soma, MAXIMO_DE_UNIDADES)),
    resultado: soma > MAXIMO_DE_UNIDADES ? 'maximo' : 'colocado',
  }
}

export function mudarQuantidade(itens: ItemDaLista[], produtoId: number, quantidade: number) {
  return itens.map((item) => (item.produtoId === produtoId ? { ...item, quantidade } : item))
}

export interface ItemQueSaiu {
  produtoId: number
  nome: string
  motivo: 'EM_FALTA' | 'EXCLUIDO'
}

/** Junta a lista com o catálogo de agora. O valor é sempre o do catálogo. */
export function conferir(itens: readonly ItemDaLista[], produtos: readonly ProdutoPublico[]) {
  const vivos: { item: ItemDaLista; produto: ProdutoPublico }[] = []
  const sairam: ItemQueSaiu[] = []
  let unidades = 0
  let totalCentavos = 0
  for (const item of itens) {
    const produto = produtos.find(({ id }) => id === item.produtoId)
    if (produto && !produto.emFalta) {
      vivos.push({ item, produto })
      unidades += item.quantidade
      totalCentavos += produto.precoCentavos * item.quantidade
    } else {
      const { produtoId, nome } = item
      sairam.push({ produtoId, nome, motivo: produto ? 'EM_FALTA' : 'EXCLUIDO' })
    }
  }
  return { vivos, sairam, unidades, totalCentavos }
}
