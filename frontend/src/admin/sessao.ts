import { type QueryClient, useQuery } from '@tanstack/react-query'
import { buscarEu } from '../api/acesso'
import { chaves } from '../api/chaves'
import { configurarAcesso } from '../api/cliente'
import type { Eu } from '../api/tipos'

const CHAVE_DA_QUEDA = ['sessao-terminou']

/**
 * Entrar, sair e 401: nada pode sobrar no cache, nem a senha provisória. É um clear() que mantém
 * viva a consulta `eu`, porque é ela que leva a pessoa para a tela certa (ver Protegida).
 */
export function trocarSessao(cliente: QueryClient, eu: Eu | null, terminou = false) {
  cliente.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== chaves.eu[0] })
  cliente.getMutationCache().clear()
  cliente.setQueryData(chaves.eu, eu)
  if (terminou) cliente.setQueryData(CHAVE_DA_QUEDA, true)
}

export function sessaoTerminou(cliente: QueryClient) {
  return cliente.getQueryData<boolean>(CHAVE_DA_QUEDA) === true
}

export function ligarAcesso(cliente: QueryClient) {
  configurarAcesso({ sessaoTerminou: () => trocarSessao(cliente, null, true) })
}

/** `data` null: ninguém entrou. Não se atualiza sozinha: quem percebe a queda é o 401 das outras. */
export function useEu() {
  return useQuery({ queryKey: chaves.eu, queryFn: buscarEu, staleTime: Infinity })
}
