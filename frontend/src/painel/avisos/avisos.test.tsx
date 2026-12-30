import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarClienteDeConsultas } from '../../api/consultas'
import type { AgendaPainel, Eu, PedidoNovo, PedidoPainel, PedidosPainel } from '../../api/tipos'
import { Aplicacao } from '../../gestao/Aplicacao'
import { ligarAcesso } from '../../gestao/sessao'
import { rotas } from '../rotas'

vi.setConfig({ testTimeout: 20_000 })

const AGORA = Date.parse('2027-01-12T18:00:00Z')
const EU: Eu = { papel: 'LOJA', email: 'flor@exemplo.com', trocarSenha: false, loja: { nome: 'Ateliê Pétala' } }
const NOVOS = 'GET /painel/pedidos/novos'
const VISTOS = 'POST /painel/pedidos/vistos'
const SEMANA = 'GET /painel/pedidos?dia=2027-01-12&ate=2027-01-18'
const TODOS = 'GET /painel/pedidos?periodo=30D'
const AGENDA: AgendaPainel = {
  mes: '2027-01',
  vendidoCentavos: 0,
  esperando: 0,
  dias: ['12', '13', '14', '15', '16', '17', '18'].map((dia) => ({ data: `2027-01-${dia}`, pedidos: 0 })),
}

const pedido = (id: number, mais: Partial<PedidoPainel> = {}): PedidoPainel => ({
  id,
  visto: false,
  numero: id,
  itens: [{ nome: `Buquê ${id}`, precoCentavos: 18900, quantidade: 1, subtotalCentavos: 18900, fotoId: null }],
  totalCentavos: 18900,
  dataDesejada: '2027-01-13',
  periodo: 'MANHA',
  modalidade: 'ENTREGA',
  clube: null,
  status: 'ENVIADO',
  criadoEm: '2027-01-12T17:59:00Z',
  statusEm: '2027-01-12T17:59:00Z',
  ...mais,
})
const comoNovo = ({ id, numero, itens, totalCentavos, dataDesejada, periodo, modalidade, criadoEm }: PedidoPainel): PedidoNovo => ({
  id, numero, resumo: itens[0]?.nome ?? '', totalCentavos, data: dataDesejada, periodo, modalidade, criadoEm,
})
const pagina = (pedidos: PedidoPainel[], mais: Partial<PedidosPainel> = {}): PedidosPainel => ({
  resumo: { recebidos: pedidos.length, vendidos: 0, valorVendidoCentavos: 0 },
  pedidos,
  temMais: false,
  existePedido: true,
  ...mais,
})

type Resposta = [status: number, corpo?: unknown] | 'SEM_REDE' | 'PRESA'
let servidor: Record<string, Resposta | ((corpo: never) => Resposta)>
let envios: { rota: string; corpo: unknown }[]
/** Pedidos do horto, do mais novo ao mais antigo. As rotas leem daqui. */
let banco: PedidoPainel[]

const quantas = (rota: string) => envios.filter((um) => um.rota === rota).length
const corposDe = (rota: string) => envios.filter((um) => um.rota === rota).map(({ corpo }) => corpo)
const chega = (...pedidos: PedidoPainel[]) => {
  banco = [...pedidos, ...banco]
}
/** Certa mesmo com o relógio do aparelho errado. */
let horaDoServidor: () => number
const novos = (): Resposta => {
  const naoVistos = banco.filter(({ visto }) => !visto)
  return [200, { agora: new Date(horaDoServidor()).toISOString(), naoVistos: naoVistos.length, ultimoId: Math.max(0, ...banco.map(({ id }) => id)), pedidos: naoVistos.slice(0, 20).map(comoNovo) }]
}

let toques: number
let estadoDoSom: AudioContextState
class AudioFalso extends EventTarget {
  currentTime = 0
  destination = {}
  state: AudioContextState = 'suspended'
  resume = async () => {
    this.state = estadoDoSom
    this.dispatchEvent(new Event('statechange'))
  }
  close = async () => undefined
  createGain = () => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: (para: unknown) => para })
  createOscillator = () => ({ frequency: {}, connect: (para: unknown) => para, start: () => void toques++, stop: vi.fn() })
}
class NotificacaoFalsa {
  static permission: NotificationPermission = 'default'
  static requestPermission = vi.fn(async () => NotificacaoFalsa.permission)
  static feitas: NotificacaoFalsa[] = []
  onclick?: () => void
  close = vi.fn()
  titulo: string
  opcoes: NotificationOptions
  constructor(titulo: string, opcoes: NotificationOptions) {
    this.titulo = titulo
    this.opcoes = opcoes
    NotificacaoFalsa.feitas.push(this)
  }
}
/** `recado` faz o papel de outra aba. */
class CanalFalso {
  static abertos = new Set<CanalFalso>()
  static enviados: [string, unknown][] = []
  onmessage: ((evento: { data: unknown }) => void) | null = null
  nome: string
  constructor(nome: string) {
    this.nome = nome
    CanalFalso.abertos.add(this)
  }
  postMessage(data: unknown) {
    CanalFalso.enviados.push([this.nome, data])
    if (data === 'ALGUEM_A_VISTA?' && outraAVista) setTimeout(() => recado(this.nome, 'EU'), 5)
  }
  close() {
    CanalFalso.abertos.delete(this)
  }
}
let outraAVista: boolean
function recado(nome: string, data: unknown) {
  for (const canal of CanalFalso.abertos) if (canal.nome === nome) canal.onmessage?.({ data })
}
let observados: Map<Element, IntersectionObserverCallback>
class ObservadorFalso {
  aoMudar: IntersectionObserverCallback
  meus: Element[] = []
  constructor(aoMudar: IntersectionObserverCallback) {
    this.aoMudar = aoMudar
  }
  observe = (alvo: Element) => {
    this.meus.push(alvo)
    observados.set(alvo, this.aoMudar)
  }
  disconnect = () => this.meus.forEach((alvo) => observados.delete(alvo))
}
const naTela = (parte: number) =>
  act(() => {
    for (const aoMudar of [...observados.values()]) aoMudar([{ intersectionRatio: parte } as IntersectionObserverEntry], {} as IntersectionObserver)
  })
function esconderAba(escondida: boolean) {
  Object.defineProperty(document, 'hidden', { value: escondida, configurable: true })
  Object.defineProperty(document, 'visibilityState', { value: escondida ? 'hidden' : 'visible', configurable: true })
  act(() => void document.dispatchEvent(new Event('visibilitychange', { bubbles: true })))
}
function conexao(ligada: boolean) {
  Object.defineProperty(navigator, 'onLine', { value: ligada, configurable: true })
  act(() => void window.dispatchEvent(new Event(ligada ? 'online' : 'offline')))
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: AGORA })
  localStorage.clear()
  horaDoServidor = Date.now
  envios = []
  banco = [pedido(10, { visto: true })]
  toques = 0
  outraAVista = false
  CanalFalso.enviados = []
  estadoDoSom = 'running'
  observados = new Map()
  NotificacaoFalsa.permission = 'default'
  NotificacaoFalsa.feitas = []
  servidor = {
    'GET /acesso/eu': [200, EU],
    'GET /painel/produtos': [200, { produtos: [], limite: 300, campoExtra: null }],
    'GET /painel/link': [200, { endereco: 'https://flor.exemplo.com', nome: 'Ateliê Pétala', cidade: null, fotos: [] }],
    'GET /painel/pedidos/agenda': [200, AGENDA],
    [SEMANA]: () => [200, pagina(banco.filter(({ dataDesejada }) => dataDesejada <= '2027-01-18'))],
    [TODOS]: () => [200, pagina(banco)],
    [NOVOS]: novos,
    [VISTOS]: ({ ids }: { ids: number[] }) => {
      banco = banco.map((um) => (ids.includes(um.id) ? { ...um, visto: true } : um))
      return [204]
    },
  }
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('scrollY', 0)
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn() })
  vi.stubGlobal('IntersectionObserver', ObservadorFalso)
  vi.stubGlobal('AudioContext', AudioFalso)
  vi.stubGlobal('Notification', NotificacaoFalsa)
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const corte = new AbortController()
    setTimeout(() => corte.abort(new DOMException('x', 'TimeoutError')), ms)
    return corte.signal
  })
  vi.stubGlobal('BroadcastChannel', CanalFalso)
  vi.stubGlobal('fetch', async (caminho: string, { method, body, signal }: RequestInit) => {
    const rota = `${method} ${caminho.replace('/api', '')}`
    const corpo: unknown = typeof body === 'string' ? JSON.parse(body) : body
    envios.push({ rota, corpo })
    const regra = servidor[rota]
    const resposta = typeof regra === 'function' ? regra(corpo as never) : regra
    if (!resposta) throw new Error(`Sem resposta para ${rota}`)
    if (resposta === 'PRESA') {
      return new Promise((_, falhar) => signal?.addEventListener('abort', () => falhar(signal.reason)))
    }
    if (resposta === 'SEM_REDE') throw new TypeError('Failed to fetch')
    return new Response(resposta[1] === undefined ? null : JSON.stringify(resposta[1]), { status: resposta[0] })
  })
})
afterEach(() => {
  esconderAba(false)
  conexao(true)
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const passar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const usuario = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
const sino = (nome: string) => screen.findByRole('button', { name: nome })
const mensagem = () => document.querySelector('.g-mensagem')

async function abrir(caminho = '/produtos') {
  const cliente = criarClienteDeConsultas()
  ligarAcesso(cliente)
  const roteador = createMemoryRouter(rotas, { initialEntries: [caminho] })
  // Como no site: os efeitos rodam duas vezes, e o aviso tem de sair uma.
  render(<StrictMode><Aplicacao cliente={cliente} roteador={roteador} /></StrictMode>)
  await waitFor(() => expect(quantas(NOVOS)).toBeGreaterThan(0))
  await passar(100)
  return { cliente, rota: () => roteador.state.location.pathname, ir: (para: string) => act(() => roteador.navigate(para)) }
}

describe('chegada', () => {
  it('ao abrir, é calado: só o número no sino e no título', async () => {
    chega(pedido(12), pedido(11))
    await abrir()
    await sino('Avisos, 2 pedidos novos')
    expect(document.title).toBe('(2) Produtos | Ateliê Pétala')
    await usuario.click(document.body)
    await passar(40_000)
    expect(mensagem()).toBeNull()
    expect(toques).toBe(0)
  })

  it('em até 20 s avisa em qualquer tela: sino, mensagem, título e som, uma vez só', async () => {
    const { ir } = await abrir()
    await sino('Avisos, nenhum pedido novo')
    await usuario.click(document.body)
    chega(pedido(11))
    await passar(20_000)
    await sino('Avisos, 1 pedido novo')
    expect(mensagem()).toHaveTextContent(/Pedido novoBuquê 11, R\$\s189,00/)
    expect(document.title).toBe('(1) Produtos | Ateliê Pétala')
    expect(toques).toBe(2)
    await passar(9_500)
    expect(mensagem()).not.toBeNull()
    await passar(1_000)
    await passar(200)
    expect(mensagem()).toBeNull()

    await ir('/conta')
    await screen.findByRole('heading', { level: 1 })
    expect(document.title).toBe('(1) Conta | Ateliê Pétala')
    await passar(60_000)
    expect(mensagem()).toBeNull()
    expect(toques).toBe(2)
  })

  it('três na mesma consulta viram um aviso; com ele aberto, soma e recomeça os 10 s', async () => {
    const { rota } = await abrir()
    await usuario.click(document.body)
    chega(pedido(13), pedido(12), pedido(11))
    await passar(20_000)
    expect(mensagem()).toHaveTextContent('3 pedidos novosVeja quais são na lista.')
    expect(toques).toBe(2)
    await passar(8_000)
    chega(pedido(14))
    esconderAba(false)
    await passar(8_000)
    expect(mensagem()).toHaveTextContent('4 pedidos novos')
    await usuario.click(within(mensagem() as HTMLElement).getByRole('button', { name: 'Ver pedidos' }))
    expect(rota()).toBe('/pedidos')
    expect(mensagem()).toBeNull()
  })

  it('o tempo da mensagem para com o foco nela e com a aba escondida', async () => {
    await abrir()
    chega(pedido(11))
    await passar(20_000)
    act(() => screen.getByRole('button', { name: 'Ver pedido' }).focus())
    await passar(15_000)
    expect(mensagem()).not.toBeNull()
    await usuario.click(screen.getByRole('button', { name: 'Fechar aviso' }))
    await passar(200)
    expect(mensagem()).toBeNull()
    expect(await sino('Avisos, 1 pedido novo')).toHaveFocus()

    esconderAba(true)
    chega(pedido(12))
    await passar(60_000)
    esconderAba(false)
    expect(mensagem()).toHaveTextContent('Buquê 12')
  })

  it('texto do servidor nunca vira HTML', async () => {
    await abrir()
    chega(pedido(11, { itens: [{ ...pedido(11).itens[0], nome: '<img src=x onerror=alert(1)>' } as PedidoPainel['itens'][0]] }))
    await passar(20_000)
    expect(mensagem()).toHaveTextContent('<img src=x onerror=alert(1)>')
    expect(mensagem()?.querySelector('img')).toBeNull()
  })

  it('visto em outro aparelho some do sino sem avisar', async () => {
    chega(pedido(11))
    await abrir()
    await sino('Avisos, 1 pedido novo')
    banco = banco.map((um) => ({ ...um, visto: true }))
    await passar(20_000)
    await sino('Avisos, nenhum pedido novo')
    expect(mensagem()).toBeNull()
  })
})

describe('sessão', () => {
  const NEGADO: Resposta = [401, { codigo: 'NAO_AUTENTICADO', mensagem: 'x', campos: {} }]
  const VALE = { ...EU, email: 'vale@exemplo.com', loja: { nome: 'Horto do Vale' } }

  it('401 atrasado, com a sessão valendo, não tira ninguém da tela nem entra em laço', async () => {
    const { rota } = await abrir()
    servidor[NOVOS] = NEGADO
    const eus = quantas('GET /acesso/eu')
    const antes = quantas(NOVOS)
    await passar(20_100)
    await passar(5_000)
    expect(rota()).toBe('/produtos')
    // Pergunta quem é e refaz uma vez. O segundo 401 seguido só pergunta.
    expect(quantas(NOVOS)).toBe(antes + 2)
    expect(quantas('GET /acesso/eu')).toBe(eus + 2)
    chega(pedido(11))
    servidor[NOVOS] = novos
    await passar(20_000)
    expect(mensagem()).toHaveTextContent('Buquê 11')
    expect(screen.queryByText('Sua sessão terminou. Entre de novo.')).toBeNull()
  })

  it('/eu sem resposta não prova que a sessão acabou', async () => {
    const { rota } = await abrir()
    servidor[NOVOS] = NEGADO
    servidor['GET /acesso/eu'] = 'SEM_REDE'
    await passar(20_100)
    expect(rota()).toBe('/produtos')
  })

  it.each([
    ['o recado', () => act(() => recado('sessao-da-gestao', 'MUDOU'))],
    ['a volta à aba', () => esconderAba(false)],
  ])('outra aba entrou em outro horto: com %s, tudo passa a ser dele, calado', async (_, avisar) => {
    const { cliente } = await abrir('/')
    await screen.findByRole('article', { name: /Buquê 10/ })
    servidor['GET /acesso/eu'] = [200, VALE]
    banco = [pedido(52), pedido(51)]
    avisar()
    await passar(200)
    expect(screen.getByText('Horto do Vale')).toBeInTheDocument()
    expect(screen.queryByRole('article', { name: /Buquê 10/ })).toBeNull()
    expect(await screen.findByRole('article', { name: /Buquê 52/ })).toBeInTheDocument()
    expect(JSON.stringify(cliente.getQueriesData({}))).not.toContain('Buquê 10')
    expect(mensagem()).toBeNull()
  })

  it('outra aba saiu: esta também sai, sem dizer que a sessão terminou', async () => {
    const { rota } = await abrir()
    servidor['GET /acesso/eu'] = NEGADO
    act(() => recado('sessao-da-gestao', 'MUDOU'))
    await passar(200)
    expect(rota()).toBe('/entrar')
    expect(screen.queryByText('Sua sessão terminou. Entre de novo.')).toBeNull()
  })

  it('sair aqui avisa as outras abas, uma vez', async () => {
    await abrir()
    servidor['POST /acesso/sair'] = [204]
    await usuario.click(screen.getByRole('button', { name: 'Sair' }))
    await passar(100)
    expect(CanalFalso.enviados.filter(([nome]) => nome === 'sessao-da-gestao')).toEqual([['sessao-da-gestao', 'MUDOU']])
  })

  it('sem entrar ou com senha provisória, não consulta', async () => {
    for (const eu of [[401, { codigo: 'NAO_AUTENTICADO', mensagem: 'x', campos: {} }], [200, { ...EU, trocarSenha: true }]] as const) {
      servidor['GET /acesso/eu'] = [...eu]
      const cliente = criarClienteDeConsultas()
      const { unmount } = render(<Aplicacao cliente={cliente} roteador={createMemoryRouter(rotas)} />)
      await screen.findByRole('heading', { level: 1 })
      await passar(45_000)
      expect(quantas(NOVOS)).toBe(0)
      unmount()
    }
  })

  it('401 leva para entrar e para de consultar', async () => {
    const { rota } = await abrir()
    servidor[NOVOS] = NEGADO
    servidor['GET /acesso/eu'] = NEGADO
    await passar(20_100)
    expect(rota()).toBe('/entrar')
    expect(await screen.findByText('Sua sessão terminou. Entre de novo.')).toBeInTheDocument()
    expect(document.title).toBe('Entrar | Painel do horto')
    const antes = quantas(NOVOS)
    await passar(120_000)
    expect(quantas(NOVOS)).toBe(antes)
  })

  it('outro horto na mesma aba começa calado, com os números dele', async () => {
    chega(pedido(11))
    await abrir()
    await sino('Avisos, 1 pedido novo')
    servidor['POST /acesso/sair'] = [204]
    await usuario.click(screen.getByRole('button', { name: 'Sair' }))
    servidor['POST /acesso/entrar'] = [200, { ...EU, email: 'vale@exemplo.com', loja: { nome: 'Horto do Vale' } }]
    // Ids maiores: com a memória do horto anterior, avisariam.
    banco = [pedido(52), pedido(51)]
    await usuario.type(await screen.findByLabelText('E-mail'), 'vale@exemplo.com')
    await usuario.type(screen.getByLabelText('Senha'), 'uma-senha-qualquer')
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))
    await sino('Avisos, 2 pedidos novos')
    await passar(20_000)
    expect(document.title).toBe('(2) Pedidos | Horto do Vale')
    expect(mensagem()).toBeNull()
    expect(toques).toBe(0)
    chega(pedido(53))
    await passar(20_000)
    expect(mensagem()).toHaveTextContent('Buquê 53')
  })
})

describe('falha', () => {
  const FAIXA = 'Os pedidos pararam de atualizar. Tentando de novo.'

  it('três seguidas mostram a faixa, com 20, 40 e 60 s; ao voltar, some e avisa uma vez', async () => {
    await abrir()
    servidor[NOVOS] = 'SEM_REDE'
    const antes = quantas(NOVOS)
    await passar(40_000)
    expect(screen.queryByText(FAIXA)).toBeNull()
    await passar(20_000)
    expect(screen.getByText(FAIXA)).toBeInTheDocument()
    expect(quantas(NOVOS)).toBe(antes + 3)
    await passar(20_500)
    expect(quantas(NOVOS)).toBe(antes + 4)
    await passar(20_000)
    expect(quantas(NOVOS)).toBe(antes + 4)
    await passar(20_500)
    expect(quantas(NOVOS)).toBe(antes + 5)
    await passar(50_000)
    expect(quantas(NOVOS)).toBe(antes + 5)
    chega(pedido(11))
    servidor[NOVOS] = novos
    await passar(10_500)
    expect(screen.queryByText(FAIXA)).toBeNull()
    expect(mensagem()).toHaveTextContent('Buquê 11')
    await passar(20_500)
    expect(quantas(NOVOS)).toBe(antes + 7)
  })

  it('sem internet, só o aviso do aparelho; ao voltar, consulta na hora', async () => {
    await abrir()
    servidor[NOVOS] = 'SEM_REDE'
    conexao(false)
    await passar(65_000)
    expect(screen.getByText('Sem internet. Confira a conexão.')).toBeInTheDocument()
    expect(screen.queryByText(FAIXA)).toBeNull()
    chega(pedido(11))
    servidor[NOVOS] = novos
    conexao(true)
    await passar(100)
    expect(mensagem()).toHaveTextContent('Buquê 11')
    expect(screen.queryByText(FAIXA)).toBeNull()
  })

  it.each(['SEM_REDE', 'PRESA'] as const)('%s ao abrir, com o relógio do aparelho errado: avisa só o que chegou depois', async (falha) => {
    const erro = 5 * 365 * 24 * 60 * 60_000
    horaDoServidor = () => Date.now() - erro
    chega(pedido(11, { criadoEm: new Date(horaDoServidor() - 60_000).toISOString() }))
    servidor[NOVOS] = falha
    await abrir()
    await passar(5_000)
    chega(pedido(12, { criadoEm: new Date(horaDoServidor()).toISOString() }))
    servidor[NOVOS] = novos
    await passar(20_000)
    await sino('Avisos, 2 pedidos novos')
    expect(mensagem()).toHaveTextContent('Buquê 12')
  })

  it('sem resposta ao abrir, o sino oferece tentar de novo', async () => {
    servidor[NOVOS] = 'SEM_REDE'
    await abrir()
    await usuario.click(await sino('Avisos, nenhum pedido novo'))
    expect(await screen.findByText('Não deu para carregar os avisos.')).toBeInTheDocument()
  })

  it('consulta presa é cortada em 8 s e refeita na hora', async () => {
    await abrir()
    const antes = quantas(NOVOS)
    servidor[NOVOS] = 'PRESA'
    await passar(20_000)
    expect(quantas(NOVOS)).toBe(antes + 1)
    chega(pedido(11))
    servidor[NOVOS] = novos
    await passar(8_100)
    expect(quantas(NOVOS)).toBe(antes + 2)
    expect(mensagem()).toHaveTextContent('Buquê 11')
  })
})

describe('sino', () => {
  it('mostra os novos, foca o título, não marca ao abrir e Esc devolve o foco', async () => {
    chega(pedido(12, { modalidade: 'RETIRADA', periodo: 'TARDE' }), pedido(11))
    await abrir()
    await usuario.click(await sino('Avisos, 2 pedidos novos'))
    const lista = await screen.findByRole('dialog', { name: 'Pedidos novos' })
    expect(within(lista).getByRole('heading', { name: 'Pedidos novos' })).toHaveFocus()
    expect(lista).toHaveTextContent('Deixe o painel aberto para receber avisos.')
    const linhas = within(lista).getAllByRole('listitem')
    expect(linhas[0]).toHaveTextContent(/Buquê 12 R\$\s189,00 Retirada amanhã à tarde · há 1 minuto/)
    expect(linhas[1]).toHaveTextContent('Entrega amanhã de manhã')
    chega(pedido(13))
    await passar(20_000)
    expect(within(lista).getAllByRole('listitem')).toHaveLength(3)
    expect(mensagem()).toBeNull()
    expect(quantas(VISTOS)).toBe(0)
    await usuario.keyboard('{Escape}')
    await passar(200)
    expect(await sino('Avisos, 3 pedidos novos')).toHaveFocus()
  })

  it('"Marcar todos" envia os mostrados e continua com o resto; se falhar, avisa', async () => {
    chega(...Array.from({ length: 23 }, (_, i) => pedido(40 - i)))
    await abrir()
    await usuario.click(await sino('Avisos, 23 pedidos novos'))
    expect(await screen.findByText('E mais 3 pedidos novos.')).toBeInTheDocument()
    const certo = servidor[VISTOS]
    servidor[VISTOS] = 'SEM_REDE'
    await usuario.click(screen.getByRole('button', { name: 'Marcar todos como vistos' }))
    expect(await screen.findByText('Não deu para marcar. Tente de novo.')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(20)
    if (certo) servidor[VISTOS] = certo
    await usuario.click(screen.getByRole('button', { name: 'Marcar todos como vistos' }))
    expect(await screen.findByText('Buquê 18')).toBeInTheDocument()
    expect(corposDe(VISTOS).at(-1)).toEqual({ ids: Array.from({ length: 20 }, (_, i) => 40 - i) })
    expect(screen.queryByText('Buquê 40')).toBeNull()
    await usuario.click(screen.getByRole('button', { name: 'Marcar todos como vistos' }))
    expect(await screen.findByText('Nenhum pedido novo.')).toBeInTheDocument()
    await passar(40_000)
    expect(mensagem()).toBeNull()
    expect(document.title).toBe('Produtos | Ateliê Pétala')
  })
})

describe('som e aviso do computador', () => {
  it('desligado não toca, e a escolha fica no aparelho', async () => {
    await abrir()
    await usuario.click(await sino('Avisos, nenhum pedido novo'))
    await usuario.click(await screen.findByRole('switch', { name: 'Som de pedido novo' }))
    expect(localStorage.getItem('som-do-aviso:v1')).toBe('desligado')
    chega(pedido(11))
    await passar(20_000)
    expect(toques).toBe(0)
    // Ligar toca uma vez, como prova.
    await usuario.click(screen.getByRole('switch', { name: 'Som de pedido novo' }))
    expect(localStorage.getItem('som-do-aviso:v1')).toBeNull()
    await waitFor(() => expect(toques).toBe(2))
  })

  it('bloqueado oferece ativar, sem insistir', async () => {
    estadoDoSom = 'suspended'
    await abrir()
    await usuario.click(await sino('Avisos, nenhum pedido novo'))
    const ativar = await screen.findByRole('button', { name: 'Toque para ativar o som' })
    chega(pedido(11))
    await passar(20_000)
    expect(toques).toBe(0)
    estadoDoSom = 'running'
    await usuario.click(ativar)
    expect(await screen.findByRole('switch', { name: 'Som de pedido novo' })).toBeChecked()
    expect(toques).toBe(2)
  })

  it('a permissão só é pedida no toque; aba escondida notifica só o resumo, e tocar leva ao pedido', async () => {
    const { rota } = await abrir()
    await usuario.click(await sino('Avisos, nenhum pedido novo'))
    expect(NotificacaoFalsa.requestPermission).not.toHaveBeenCalled()
    NotificacaoFalsa.permission = 'default'
    await usuario.click(await screen.findByRole('button', { name: 'Avisar neste computador' }))
    // Fechou a pergunta sem responder: o botão continua.
    NotificacaoFalsa.permission = 'granted'
    await usuario.click(await screen.findByRole('button', { name: 'Avisar neste computador' }))
    expect(await screen.findByRole('switch', { name: 'Avisar neste computador' })).toBeChecked()
    await usuario.keyboard('{Escape}')

    chega(pedido(11))
    await passar(20_000)
    expect(NotificacaoFalsa.feitas).toHaveLength(0)
    esconderAba(true)
    chega(pedido(12))
    await passar(20_000)
    expect(NotificacaoFalsa.feitas).toMatchObject([{ titulo: 'Pedido novo', opcoes: { body: 'Buquê 12' } }])
    chega(pedido(14), pedido(13))
    await passar(20_000)
    expect(NotificacaoFalsa.feitas[1]).toMatchObject({ titulo: '2 pedidos novos', opcoes: { body: 'Toque para abrir o painel.' } })
    vi.stubGlobal('focus', vi.fn())
    act(() => NotificacaoFalsa.feitas[0]?.onclick?.())
    expect(rota()).toBe('/')
  })

  it('outra aba do painel à vista: a escondida não notifica', async () => {
    NotificacaoFalsa.permission = 'granted'
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_: string, fazer: () => unknown) => fazer() } })
    await abrir()
    esconderAba(true)
    outraAVista = true
    chega(pedido(11))
    await passar(21_000)
    expect(NotificacaoFalsa.feitas).toHaveLength(0)
    outraAVista = false
    chega(pedido(12))
    await passar(21_000)
    expect(NotificacaoFalsa.feitas).toHaveLength(1)
    Reflect.deleteProperty(navigator, 'locks')
  })

  it('negada explica onde liberar; sem HTTPS não aparece nada', async () => {
    NotificacaoFalsa.permission = 'denied'
    await abrir()
    await usuario.click(await sino('Avisos, nenhum pedido novo'))
    expect(await screen.findByText(/^O navegador bloqueou os avisos\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Avisar neste computador' })).toBeNull()
    await usuario.keyboard('{Escape}')
    await passar(200)
    vi.stubGlobal('isSecureContext', false)
    await usuario.click(await sino('Avisos, nenhum pedido novo'))
    await screen.findByText('Nenhum pedido novo.')
    expect(screen.queryByText(/O navegador bloqueou/)).toBeNull()
  })
})

describe('lista de pedidos', () => {
  it('visto depois de 2 s com metade na tela e a aba à frente, em um envio só', async () => {
    chega(pedido(12), pedido(11))
    await abrir('/')
    expect(await screen.findByRole('article', { name: 'Novo. 1x Buquê 12' })).toBeInTheDocument()
    naTela(0.4)
    await passar(5_000)
    naTela(0.6)
    await passar(1_500)
    esconderAba(true)
    await passar(5_000)
    expect(quantas(VISTOS)).toBe(0)
    esconderAba(false)
    // Voltar à aba atualiza a lista uma vez; marcar, nenhuma.
    await passar(1_500)
    const antes = quantas(SEMANA)
    await passar(1_000)
    expect(corposDe(VISTOS)).toEqual([{ ids: [12, 11] }])
    // A marca some aos poucos, sem mexer no resto nem buscar a lista de novo.
    expect(await screen.findByRole('article', { name: '1x Buquê 12' })).toBeInTheDocument()
    expect(document.querySelectorAll('.g-marca[data-visto]')).toHaveLength(2)
    await sino('Avisos, nenhum pedido novo')
    expect(quantas(SEMANA)).toBe(antes)
  })

  it('se marcar falhar, tenta depois', async () => {
    chega(pedido(11))
    const certo = servidor[VISTOS]
    servidor[VISTOS] = 'SEM_REDE'
    await abrir('/')
    await screen.findByRole('article', { name: /Buquê 11/ })
    naTela(1)
    await passar(2_500)
    expect(quantas(VISTOS)).toBe(1)
    await sino('Avisos, 1 pedido novo')
    if (certo) servidor[VISTOS] = certo
    await passar(20_000)
    expect(corposDe(VISTOS)).toEqual([{ ids: [11] }, { ids: [11] }])
    await sino('Avisos, nenhum pedido novo')
  })

  it('no alto, o pedido entra direto; rolada, a lista espera o toque', async () => {
    await abrir('/')
    await screen.findByRole('article', { name: /Buquê 10/ })
    chega(pedido(11))
    await passar(20_000)
    expect(await screen.findByRole('article', { name: /Buquê 11/ })).toBeInTheDocument()

    vi.stubGlobal('scrollY', 400)
    act(() => void window.dispatchEvent(new Event('scroll')))
    chega(pedido(12))
    await passar(20_000)
    const mostrar = await screen.findByRole('button', { name: '1 pedido novo' })
    expect(screen.queryByRole('article', { name: /Buquê 12/ })).toBeNull()
    await usuario.click(mostrar)
    expect(screen.getByRole('article', { name: /Buquê 12/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Novo. 1x Buquê 12' })).toHaveFocus()
    expect(screen.queryByRole('button', { name: '1 pedido novo' })).toBeNull()
  })

  it('no meio de um toque ou com o foco em um cartão, também espera', async () => {
    await abrir('/')
    const vendi = await screen.findByRole('button', { name: 'Vendi' })
    act(() => vendi.focus())
    chega(pedido(11))
    await passar(20_000)
    expect(screen.getByRole('button', { name: '1 pedido novo' })).toBeInTheDocument()
    act(() => vendi.blur())
    await passar(50)
    expect(screen.getByRole('article', { name: /Buquê 11/ })).toBeInTheDocument()
    act(() => void window.dispatchEvent(new Event('pointerdown')))
    chega(pedido(12))
    await passar(20_000)
    expect(screen.getByRole('button', { name: '1 pedido novo' })).toBeInTheDocument()
    act(() => void window.dispatchEvent(new Event('pointerup')))
    await passar(700)
    expect(screen.getByRole('article', { name: /Buquê 12/ })).toBeInTheDocument()
  })

  it('a frase fica acima da lista, mesmo vazia', async () => {
    banco = []
    await abrir('/')
    const frase = 'O pedido aparece aqui quando o cliente termina a compra. Se a mensagem não chegou no seu WhatsApp, ele pode não ter enviado.'
    expect(await screen.findByText(frase)).toBeInTheDocument()
  })
})

describe('"Ver pedido"', () => {
  const daMensagem = async (depois: PedidoPainel) => {
    chega(depois)
    await passar(20_000)
    await usuario.click(await screen.findByRole('button', { name: 'Ver pedido' }))
  }

  it('leva ao cartão, com foco e destaque de 2 s, e marca como visto', async () => {
    const { rota } = await abrir()
    await daMensagem(pedido(11))
    expect(rota()).toBe('/')
    const cartao = await screen.findByRole('article', { name: /Buquê 11/ })
    await waitFor(() => expect(within(cartao).getByRole('heading')).toHaveFocus())
    expect(cartao.querySelector('.g-destaque')).not.toBeNull()
    await passar(2_100)
    expect(cartao.querySelector('.g-destaque')).toBeNull()
    expect(corposDe(VISTOS)).toEqual([{ ids: [11] }])
    await sino('Avisos, nenhum pedido novo')
  })

  it('com a semana cortada, escolhe o dia dele', async () => {
    servidor[SEMANA] = [200, pagina([pedido(10, { visto: true })], { temMais: true })]
    servidor['GET /painel/pedidos?dia=2027-01-15&ate=2027-01-15'] = () => [200, pagina(banco.filter(({ id }) => id === 11))]
    await abrir('/')
    await daMensagem(pedido(11, { dataDesejada: '2027-01-15' }))
    expect(await screen.findByRole('article', { name: /Buquê 11/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sexta-feira, 15 de janeiro' })).toBeInTheDocument()
    await passar(2_100)
    expect(screen.getByRole('button', { name: /^sexta-feira, 15 de janeiro/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('entrega depois dos 7 dias abre em Todos os pedidos', async () => {
    const { rota } = await abrir('/')
    await daMensagem(pedido(11, { dataDesejada: '2027-02-20' }))
    await waitFor(() => expect(rota()).toBe('/pedidos'))
    const cartao = await screen.findByRole('article', { name: /Buquê 11/ })
    await waitFor(() => expect(within(cartao).getByRole('heading')).toHaveFocus())
  })

  it.each([1, 2])('já em Todos os pedidos, com a lista rolada: %i pedido(s) aparecem e recebem o foco', async (quantos) => {
    const { rota } = await abrir('/pedidos')
    await screen.findByRole('article', { name: /Buquê 10/ })
    vi.stubGlobal('scrollY', 900)
    act(() => void window.dispatchEvent(new Event('scroll')))
    const longe = { dataDesejada: '2027-02-20' }
    chega(...[pedido(12, longe), pedido(11, longe)].slice(-quantos))
    await passar(20_000)
    const maisNovo = 10 + quantos
    expect(screen.queryByRole('article', { name: new RegExp(`Buquê ${maisNovo}`) })).toBeNull()
    await usuario.click(within(mensagem() as HTMLElement).getByRole('button', { name: /^Ver pedidos?$/ }))
    await passar(200)
    expect(rota()).toBe('/pedidos')
    expect(within(screen.getByRole('article', { name: new RegExp(`Buquê ${maisNovo}`) })).getByRole('heading')).toHaveFocus()
    expect(document.querySelector('.g-chegaram button')).toBeNull()
    expect(document.querySelectorAll('.g-destaque')).toHaveLength(quantos === 1 ? 1 : 0)
  })

  it('se não estiver em lugar nenhum, diz', async () => {
    const { rota } = await abrir('/')
    servidor[SEMANA] = [200, pagina([])]
    servidor[TODOS] = [200, pagina([])]
    servidor['GET /painel/pedidos?periodo=TUDO'] = [200, pagina([])]
    await daMensagem(pedido(11))
    expect(await screen.findByText('Este pedido não está mais na lista.')).toBeInTheDocument()
    expect(rota()).toBe('/pedidos')
  })
})
