import { describe, expect, it, vi } from 'vitest'
import type { PedidoNovo, PedidosNovos } from '../../api/tipos'
import { criarVigia, intervaloMs, type Memoria, oQueAvisar, semOsVistos, somarNovidade } from './novidades'
import { haQuantoTempo, numeroCurto, quandoEntregar } from './textos'

const novo = (id: number, criadoEm = '2027-01-12T17:32:00Z'): PedidoNovo => ({
  id,
  numero: id,
  resumo: `Buquê ${id}`,
  totalCentavos: 18900,
  data: '2027-01-13',
  periodo: 'MANHA',
  modalidade: 'ENTREGA',
  criadoEm,
})
const resposta = (ids: number[], mais: Partial<PedidosNovos> = {}): PedidosNovos => ({
  agora: '2027-01-12T18:00:00Z',
  naoVistos: ids.length,
  ultimoId: Math.max(0, ...ids),
  pedidos: ids.map((id) => novo(id)),
  ...mais,
})
const vinte = (maior: number) => Array.from({ length: 20 }, (_, i) => maior - i)

describe('oQueAvisar', () => {
  const sabia = (ultimoId: number, naoVistos = 0): Memoria => ({ ultimoId, naoVistos })

  it('a primeira resposta é calada, com ou sem pedido', () => {
    expect(oQueAvisar(null, resposta([9, 8]), 0)).toEqual({ memoria: sabia(9, 2), mudou: false, pedidos: [], quantos: 0 })
    expect(oQueAvisar(null, resposta([]), 0).memoria).toEqual(sabia(0))
  })

  it('avisa só o que passou do maior id conhecido, uma vez', () => {
    const um = oQueAvisar(sabia(8, 1), resposta([9, 8]), 0)
    expect(um).toMatchObject({ mudou: true, quantos: 1, pedidos: [{ id: 9 }] })
    expect(oQueAvisar(um.memoria, resposta([9, 8]), 0).quantos).toBe(0)
    expect(oQueAvisar(um.memoria, resposta([12, 11, 10, 9, 8]), 0)).toMatchObject({ quantos: 3 })
  })

  it('primeiro pedido da loja avisa', () => {
    expect(oQueAvisar(sabia(0), resposta([1]), 0).quantos).toBe(1)
  })

  it('visto em outro aparelho sai sem avisar; se chegou e já foi visto, só refaz as listas', () => {
    expect(oQueAvisar(sabia(9, 2), resposta([8], { ultimoId: 9 }), 0)).toMatchObject({ mudou: false, quantos: 0 })
    expect(oQueAvisar(sabia(9, 1), resposta([9], { ultimoId: 10 }), 0)).toMatchObject({ mudou: true, quantos: 0 })
  })

  it('mais de 20: conta os que não vieram, e o antigo que aparece depois não avisa', () => {
    const chegada = oQueAvisar(sabia(10, 2), resposta(vinte(35), { naoVistos: 27 }), 0)
    expect(chegada).toMatchObject({ quantos: 25 })
    expect(oQueAvisar(chegada.memoria, resposta([15, 14, 13], { naoVistos: 7, ultimoId: 35 }), 0)).toMatchObject({ mudou: false, quantos: 0 })
    // Parte foi vista em outro aparelho no meio: nunca menos do que os que vieram.
    expect(oQueAvisar(sabia(10, 9), resposta(vinte(35), { naoVistos: 24 }), 0).quantos).toBe(20)
  })

  it('resposta atrasada não faz o maior id voltar', () => {
    expect(oQueAvisar(sabia(9, 1), resposta([8]), 0).memoria.ultimoId).toBe(9)
  })

  it('primeira resposta atrasada avisa o que chegou com o painel aberto, pela hora do servidor', () => {
    vi.useFakeTimers({ now: Date.parse('2031-05-05T00:00:00Z') })
    const vigia = criarVigia()
    vi.advanceTimersByTime(60_000)
    const pedidos = [novo(9, '2027-01-12T17:59:00Z'), novo(8, '2027-01-12T17:58:59Z')]
    expect(vigia.conferir(resposta([9, 8], { pedidos }))).toMatchObject({ mudou: true, quantos: 1, pedidos: [{ id: 9 }] })
    expect(vigia.conferir(resposta([9, 8], { pedidos })).quantos).toBe(0)
    vi.useRealTimers()
  })
})

it('intervalo: 20 s; depois da terceira falha, 20, 40 e no máximo 60', () => {
  expect([0, 1, 2, 3, 4, 5, 6, 50].map((falhas) => intervaloMs(falhas) / 1000)).toEqual([20, 20, 20, 20, 40, 60, 60, 60])
})

it('os vistos saem do sino e do número', () => {
  const antes = resposta([9, 8], { naoVistos: 5 })
  expect(semOsVistos(antes, new Set([9, 3]))).toMatchObject({ naoVistos: 4, pedidos: [{ id: 8 }] })
  expect(semOsVistos(antes, new Set([3]))).toBe(antes)
})

it('mensagem aberta soma os que chegam', () => {
  const chegada = oQueAvisar({ ultimoId: 8, naoVistos: 0 }, resposta([9]), 0)
  const uma = somarNovidade(null, chegada)
  expect(uma).toMatchObject({ quantos: 1, pedido: { id: 9 } })
  expect(somarNovidade(uma, chegada)).toEqual({ vez: 2, quantos: 2, pedido: null, maisNovo: chegada.pedidos[0] })
})

describe('textos', () => {
  const AGORA = Date.parse('2026-12-30T15:00:00Z')
  it.each([
    ['ENTREGA', '2026-12-30', 'MANHA', 'Entrega hoje de manhã'],
    ['ENTREGA', '2026-12-31', 'MANHA', 'Entrega amanhã de manhã'],
    ['RETIRADA', '2027-01-02', 'TARDE', 'Retirada dia\u00a002/01/2027 à tarde'],
    ['RETIRADA', '2026-12-29', null, 'Retirada dia\u00a029/12'],
  ] as const)('%s %s %s', (modalidade, data, periodo, texto) => {
    expect(quandoEntregar({ modalidade, data, periodo }, AGORA)).toBe(texto)
  })

  it('o dia é o de São Paulo', () => {
    const quase = Date.parse('2026-12-31T01:00:00Z')
    expect(quandoEntregar({ modalidade: 'ENTREGA', data: '2026-12-31', periodo: null }, quase)).toBe('Entrega amanhã')
  })

  it.each([
    [-60, 'agora mesmo'],
    [59, 'agora mesmo'],
    [60, 'há 1 minuto'],
    [59 * 60 + 59, 'há 59 minutos'],
    [60 * 60, 'há 1 hora'],
    [23 * 3600 + 3599, 'há 23 horas'],
    [24 * 3600, 'há 1 dia'],
    [7 * 24 * 3600, 'há 7 dias'],
    [8 * 24 * 3600, 'em 22/12'],
  ])('%s segundos: %s', (segundos, texto) => {
    expect(haQuantoTempo(new Date(AGORA - segundos * 1000).toISOString(), AGORA)).toBe(texto)
  })

  it('99+ acima de 99', () => {
    expect([1, 99, 100].map(numeroCurto)).toEqual(['1', '99', '99+'])
  })
})
