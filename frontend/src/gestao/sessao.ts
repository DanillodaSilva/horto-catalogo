import { type QueryClient, useQuery } from '@tanstack/react-query'
import { buscarEu } from '../api/acesso'
import { chaves } from '../api/chaves'
import { configurarAcesso } from '../api/cliente'
import type { Eu } from '../api/tipos'

/** Por que a pessoa voltou para /entrar sem pedir. */
export type Saida = 'SESSAO' | 'SUSPENSA'
const CHAVE_DA_SAIDA = ['saida']

/**
 * Entrar, sair e 401: nada de antes pode sobrar no cache, nem a senha provisória. É um clear() que
 * mantém viva a consulta `eu`, porque é ela que leva a pessoa para a tela certa (ver Protegida).
 */
export function trocarSessao(cliente: QueryClient, eu: Eu | null, saida?: Saida) {
  cliente.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== chaves.eu[0] })
  cliente.getMutationCache().clear()
  cliente.setQueryData(chaves.eu, eu)
  if (saida) cliente.setQueryData(CHAVE_DA_SAIDA, saida)
}

export function lerSaida(cliente: QueryClient) {
  return cliente.getQueryData<Saida>(CHAVE_DA_SAIDA)
}

/** No admin, só a sessão vencida acontece: as outras duas são respostas do painel. */
export function ligarAcesso(cliente: QueryClient) {
  configurarAcesso({
    sessaoTerminou: () => trocarSessao(cliente, null, 'SESSAO'),
    lojaSuspensa: () => trocarSessao(cliente, null, 'SUSPENSA'),
    trocarSenha: () =>
      cliente.setQueryData<Eu | null>(chaves.eu, (eu) => eu && { ...eu, trocarSenha: true }),
  })
}

/** `data` null: ninguém entrou. Não se atualiza sozinha: quem percebe a queda é o 401 das outras. */
export function useEu() {
  return useQuery({ queryKey: chaves.eu, queryFn: buscarEu, staleTime: Infinity })
}
