import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type MouseEvent, useRef } from 'react'
import { chaves } from '../api/chaves'
import { ErroApi } from '../api/cliente'
import {
  buscarAgenda,
  buscarAtendimento,
  buscarClube,
  buscarLink,
  listarProdutos,
} from '../api/painel'
import type { ProdutoPainel, ProdutosPainel } from '../api/tipos'
import { avisar } from '../componentes/avisar'

export const consultaDeProdutos = { queryKey: chaves.produtos, queryFn: listarProdutos }
export const consultaDoAtendimento = { queryKey: chaves.atendimento, queryFn: buscarAtendimento }
export const consultaDaAgenda = { queryKey: chaves.agenda, queryFn: buscarAgenda }
export const consultaDoClube = { queryKey: chaves.clube, queryFn: buscarClube }
export const consultaDoLink = { queryKey: chaves.link, queryFn: buscarLink }

export function useProdutos() {
  return useQuery(consultaDeProdutos)
}

/** Muda a lista já carregada. "Meu link" e "Pedidos" mostram fotos dos produtos: ficam velhos. */
export function mudarProdutos(
  cliente: QueryClient,
  mudanca: (produtos: ProdutoPainel[]) => ProdutoPainel[],
) {
  cliente.setQueryData<ProdutosPainel>(
    chaves.produtos,
    (antes) => antes && { ...antes, produtos: mudanca(antes.produtos) },
  )
  void cliente.invalidateQueries({ queryKey: chaves.link })
}

/** Preço e "em falta" do mesmo produto saem um de cada vez: os dois mudam a versão. */
export const filaDoProduto = (id: number) => `produto-${id}`

export function trocarProduto(cliente: QueryClient, produto: ProdutoPainel) {
  mudarProdutos(cliente, (lista) => lista.map((um) => (um.id === produto.id ? produto : um)))
}

/** Toque duplo sem querer: o segundo cairia no botão que acabou de trocar de sentido. */
export function toqueRepetido(evento: MouseEvent) {
  return evento.detail > 1
}

/**
 * Muda na tela antes da resposta e volta se falhar. Toques seguidos no mesmo item saem em fila;
 * só o último decide, e a volta é para o que o servidor confirmou, não para o toque anterior.
 */
export function useMudancaNaHora<V, R>({
  chave,
  fila = chave.join('-'),
  lista,
  atual,
  aplicar,
  enviar,
  aoConfirmar,
}: {
  chave: readonly (string | number)[]
  /** Gravações com a mesma fila saem uma de cada vez. */
  fila?: string
  /** Consulta que guarda o item. */
  lista: readonly string[]
  atual: V
  aplicar: (valor: V, anterior: V) => void
  enviar: (valor: V) => Promise<R>
  aoConfirmar: (resposta: R) => void
}) {
  const cliente = useQueryClient()
  const confirmado = useRef(atual)
  const pendentes = () => cliente.isMutating({ mutationKey: chave })

  const { mutate } = useMutation({
    mutationKey: chave,
    scope: { id: fila },
    mutationFn: enviar,
    onSuccess: (resposta, valor) => {
      confirmado.current = valor
      if (pendentes() === 1) aoConfirmar(resposta)
    },
    onError: (erro, valor) => {
      if (pendentes() > 1) return
      aplicar(confirmado.current, valor)
      // 401 e suspensa já levam para a tela de entrar, com a mensagem certa.
      if (erro instanceof ErroApi && (erro.status === 401 || erro.status === 403)) return
      avisar('Não deu para mudar. Tente de novo.')
      if (erro instanceof ErroApi) void cliente.invalidateQueries({ queryKey: lista })
    },
  })

  return async (valor: V) => {
    if (pendentes() === 0) confirmado.current = atual
    // Uma leitura no meio do caminho traria o valor antigo de volta.
    await cliente.cancelQueries({ queryKey: lista })
    aplicar(valor, atual)
    mutate(valor)
  }
}
