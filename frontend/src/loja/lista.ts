import type {
  ClubeEscolhido,
  Modalidade,
  PeriodoDoDia,
  ProdutoPublico,
  RitmoDoClube,
  TamanhoDoClube,
} from '../api/tipos'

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

export interface Envio {
  data: string
  periodo: PeriodoDoDia | ''
  modalidade: Modalidade
}

/** O que fica no aparelho por 7 dias. Nunca nome, telefone, endereço ou cartão. */
export interface ListaGuardada {
  salvaEm: number
  /** Um pedido só por chave: muda sempre que algo abaixo muda. */
  chave: string
  itens: ItemDaLista[]
  clube: ClubeEscolhido | null
  /** Nulo até a pessoa escolher: a tela mostra a primeira data da loja. */
  envio: Envio | null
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

export function listaVazia(agora = Date.now()): ListaGuardada {
  return { salvaEm: agora, chave: novaChave(), itens: [], clube: null, envio: null }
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

const TAMANHOS: readonly unknown[] = ['P', 'M', 'G'] satisfies TamanhoDoClube[]
const RITMOS: readonly unknown[] = ['SEMANAL', 'QUINZENAL', 'MENSAL'] satisfies RitmoDoClube[]

function lerClube(clube: unknown): ClubeEscolhido | null {
  if (typeof clube !== 'object' || clube === null) return null
  const { tamanho, ritmo, vistoCentavos } = clube as Partial<ClubeEscolhido>
  return tamanho &&
    TAMANHOS.includes(tamanho) &&
    ritmo &&
    RITMOS.includes(ritmo) &&
    typeof vistoCentavos === 'number' &&
    Number.isInteger(vistoCentavos)
    ? { tamanho, ritmo, vistoCentavos }
    : null
}

/** A versão anterior não tinha período. */
function lerEnvio(envio: unknown): Envio | null {
  if (typeof envio !== 'object' || envio === null) return null
  const { data, periodo, modalidade } = envio as Partial<Envio>
  if (typeof data !== 'string' || !/^(\d{4}-\d{2}-\d{2})?$/.test(data)) return null
  if (modalidade !== 'ENTREGA' && modalidade !== 'RETIRADA') return null
  return { data, periodo: periodo === 'MANHA' || periodo === 'TARDE' ? periodo : '', modalidade }
}

/** Lê o que está no navegador. Vencida (7 dias), estragada ou ausente: lista vazia. */
export function lerLista(texto: string | null, agora = Date.now()): ListaGuardada {
  try {
    const lida = JSON.parse(texto ?? 'null') as ListaGuardada | null
    if (!lida || !(agora - lida.salvaEm <= VALIDADE_MS) || typeof lida.chave !== 'string') {
      return listaVazia(agora)
    }
    return {
      salvaEm: lida.salvaEm,
      chave: lida.chave,
      itens: lida.itens.filter(itemValido).slice(0, MAXIMO_DE_PRODUTOS),
      clube: lerClube(lida.clube),
      envio: lerEnvio(lida.envio),
    }
  } catch {
    return listaVazia(agora)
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
