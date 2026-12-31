import { useSyncExternalStore } from 'react'
import type { Modalidade } from '../api/tipos'
import { type ItemDaLista, lerLista, listaCom, type ListaGuardada, novaChave } from './lista'

/** O navegador já separa por endereço. Com /_dev, todas as lojas dividem o mesmo: separa pelo alvo. */
function comAlvo(chave: string) {
  if (!import.meta.env.DEV) return chave
  const alvo = /(?:^|;\s*)dev_host=([a-z0-9]{3,40})(?:;|$)/.exec(document.cookie)?.[1]
  return alvo ? `${chave}:${alvo}` : chave
}

const CHAVE_DA_LISTA = comAlvo('lista:v1')
const CHAVE_DO_PEDIDO = comAlvo('pedido:v1')

/** Sem armazenamento (navegação privada, espaço cheio), tudo vale só enquanto a página está aberta. */
function ler(onde: () => Storage, chave: string) {
  try {
    return onde().getItem(chave)
  } catch {
    return null
  }
}

function gravar(onde: () => Storage, chave: string, valor: string | null) {
  try {
    if (valor === null) onde().removeItem(chave)
    else onde().setItem(chave, valor)
  } catch {
    // Fica na memória.
  }
}

const noAparelho = () => localStorage
const naAba = () => sessionStorage

const ouvintes = new Set<() => void>()
let lista = lerLista(ler(noAparelho, CHAVE_DA_LISTA))

function trocar(nova: ListaGuardada) {
  lista = nova
  gravar(noAparelho, CHAVE_DA_LISTA, nova.itens.length ? JSON.stringify(nova) : null)
  ouvintes.forEach((avisar) => avisar())
}

/** Também quando outra aba da mesma loja mexe na lista. */
export function relerLista() {
  lista = lerLista(ler(noAparelho, CHAVE_DA_LISTA))
  ouvintes.forEach((avisar) => avisar())
}

function acompanhar(avisar: () => void) {
  const aoMudarFora = (evento: StorageEvent) => {
    if (evento.key === CHAVE_DA_LISTA || evento.key === null) relerLista()
  }
  ouvintes.add(avisar)
  if (ouvintes.size === 1) window.addEventListener('storage', aoMudarFora)
  return () => {
    ouvintes.delete(avisar)
    window.removeEventListener('storage', aoMudarFora)
  }
}

export function useItens() {
  return useSyncExternalStore(acompanhar, () => lista.itens)
}

/** Itens mudaram: o próximo envio é outro pedido, com outra chave. */
export function trocarItens(itens: ItemDaLista[]) {
  trocar(listaCom(itens))
}

export function itensAgora() {
  return lista.itens
}

/** Envio que não teve resposta, para o formulário voltar igual depois de recarregar. */
export function envioSemResposta() {
  return lista.envio
}

/** A mesma chave numa nova tentativa igual; outra se a data ou a modalidade mudou. */
export function chaveDoEnvio(data: string, modalidade: Modalidade) {
  const { envio } = lista
  const outro = envio && (envio.data !== data || envio.modalidade !== modalidade)
  trocar({ ...lista, chave: outro ? novaChave() : lista.chave, envio: { data, modalidade } })
  return lista.chave
}

/** Depois de um 409, que não gravou nada. */
export function descartarChave() {
  trocar({ ...lista, chave: novaChave(), envio: null })
}

/** O que a pessoa escolheu em /lista. Só na memória: o texto do cartão não vai para o disco. */
export interface Rascunho {
  data: string
  outraData: boolean
  modalidade: Modalidade
  cartao: string
}
let rascunho: Rascunho | null = null

export function rascunhoAgora() {
  return rascunho
}

export function guardarRascunho(novo: Rascunho | null) {
  rascunho = novo
}

let ultimoPedido = ler(naAba, CHAVE_DO_PEDIDO)

/** O texto do último pedido, até fechar a aba. */
export function textoDoPedido() {
  return ultimoPedido
}

/** O pedido saiu: guarda o texto e esvazia a lista e o formulário. */
export function concluirPedido(texto: string) {
  ultimoPedido = texto
  gravar(naAba, CHAVE_DO_PEDIDO, texto)
  rascunho = null
  trocar(listaCom([]))
}
