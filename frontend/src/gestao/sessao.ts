import { type Query, type QueryClient, useQuery } from '@tanstack/react-query'
import { buscarEu } from '../api/acesso'
import { chaves } from '../api/chaves'
import { configurarAcesso } from '../api/cliente'
import type { Eu } from '../api/tipos'

/** Por que a pessoa voltou para /entrar sem pedir. */
export type Saida = 'SESSAO' | 'SUSPENSA'
const CHAVE_DA_SAIDA = ['saida']

const naoEhEu = ({ queryKey }: Query) => queryKey[0] !== chaves.eu[0]

/** Muda a cada entrada e saída: resposta de /eu pedida antes disso não vale mais. */
let vez = 0
/** As outras abas dividem o cookie: já estão na sessão nova, mesmo mostrando a anterior. */
let canal: BroadcastChannel | null = null

/** Troca quem está na sessão sem limpar nada: a mesma pessoa, com a senha nova. */
export function trocarEu(cliente: QueryClient, eu: Eu | null) {
  vez++
  cliente.setQueryData(chaves.eu, eu)
  canal?.postMessage('MUDOU')
}

function limpar(cliente: QueryClient, eu: Eu | null, saida?: Saida) {
  vez++
  cliente.removeQueries({ predicate: naoEhEu })
  cliente.getMutationCache().clear()
  cliente.setQueryData(chaves.eu, eu)
  if (saida) cliente.setQueryData(CHAVE_DA_SAIDA, saida)
}

/**
 * Entrar, sair e 401: nada de antes pode sobrar no cache, nem a senha provisória. É um clear() que
 * mantém viva a consulta `eu`, porque é ela que leva a pessoa para a tela certa (ver Protegida).
 */
export function trocarSessao(cliente: QueryClient, eu: Eu | null, saida?: Saida) {
  limpar(cliente, eu, saida)
  canal?.postMessage('MUDOU')
}

export function lerSaida(cliente: QueryClient) {
  return cliente.getQueryData<Saida>(CHAVE_DA_SAIDA)
}

/** Pergunta ao servidor de quem é a sessão e acerta a tela. Devolve se a pessoa continua a mesma. */
async function conferir(cliente: QueryClient, saida?: Saida) {
  const naVez = vez
  const agora = await buscarEu().catch(() => undefined)
  const antes = cliente.getQueryData<Eu | null>(chaves.eu)
  // Sem resposta não prova nada. Sem `antes`, a tela ainda está perguntando.
  if (agora === undefined || antes === undefined || vez !== naVez) return false
  if (!agora) {
    if (antes) limpar(cliente, null, saida)
    return false
  }
  if (antes?.email === agora.email && antes.papel === agora.papel) {
    cliente.setQueryData(chaves.eu, agora)
    return true
  }
  // Outra conta: o que está na tela é da anterior. Recomeça as consultas em uso em vez de tirá-las,
  // porque a tela pode continuar a mesma.
  vez++
  cliente.getMutationCache().clear()
  cliente.removeQueries({ predicate: naoEhEu, type: 'inactive' })
  cliente.setQueryData(chaves.eu, agora)
  void cliente.resetQueries({ predicate: naoEhEu })
  return false
}

/** Com /eu dizendo que a sessão vale, refaz o que levou 401 só uma vez neste intervalo. */
const REFAZER_MS = 10_000

let desligar: (() => void) | undefined

/** No admin, só a sessão vencida acontece: as outras duas são respostas do painel. */
export function ligarAcesso(cliente: QueryClient) {
  desligar?.()
  let conferindo: Promise<void> | null = null
  let refezEm = -Infinity

  /**
   * O 401 pode ser de um pedido que saiu com o cookie antigo, antes de entrar ou trocar a senha.
   * Vários juntos fazem uma pergunta só.
   */
  async function confirmarFim() {
    if (!(await conferir(cliente, 'SESSAO'))) return
    if (performance.now() - refezEm < REFAZER_MS) return
    refezEm = performance.now()
    // Sem esperar: um 401 na segunda vez precisa perguntar de novo.
    void cliente.invalidateQueries({
      predicate: (consulta) => naoEhEu(consulta) && consulta.state.status === 'error',
    })
  }

  configurarAcesso({
    sessaoTerminou: () => {
      conferindo ??= confirmarFim().finally(() => {
        conferindo = null
      })
    },
    lojaSuspensa: () => trocarSessao(cliente, null, 'SUSPENSA'),
    trocarSenha: () =>
      cliente.setQueryData<Eu | null>(chaves.eu, (eu) => eu && { ...eu, trocarSenha: true }),
  })

  // Outra aba entrou, saiu ou trocou de horto. Ao voltar para esta, confere de novo: o recado pode
  // não ter chegado.
  const aoVoltar = () => {
    if (!document.hidden) void conferir(cliente, 'SESSAO')
  }
  document.addEventListener('visibilitychange', aoVoltar)
  if (typeof BroadcastChannel !== 'undefined') {
    canal = new BroadcastChannel('sessao-da-gestao')
    canal.onmessage = () => void conferir(cliente)
  }
  desligar = () => {
    document.removeEventListener('visibilitychange', aoVoltar)
    canal?.close()
    canal = null
  }
}

/** `data` null: ninguém entrou. Atualiza com o 401 das outras, o recado de outra aba e a volta a esta. */
export function useEu() {
  return useQuery({ queryKey: chaves.eu, queryFn: buscarEu, staleTime: Infinity })
}
