import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarClienteDeConsultas } from '../api/consultas'
import * as foto from '../api/foto'
import * as copia from '../util/copiar'
import type { AgendaPainel, Atendimento, ClubePainel, Eu, PedidoPainel, PedidosPainel, ProdutoPainel } from '../api/tipos'
import { Aplicacao } from '../gestao/Aplicacao'
import { agendaComStatus } from './pedidos'
import { rotas } from './rotas'
import { esquemaDaSenha } from './senha'
import { ligarAcesso } from '../gestao/sessao'

// Fluxos inteiros, digitando: em computador lento passam dos 5 s do padrão.
vi.setConfig({ testTimeout: 20_000 })

const EU: Eu = { papel: 'LOJA', email: 'flor@exemplo.com', trocarSenha: false, loja: { nome: 'Flor de Exemplo' } }

const produto = (id: number, nome: string, mais: Partial<ProdutoPainel> = {}): ProdutoPainel => ({
  id,
  nome,
  categoria: 'BUQUES',
  precoCentavos: 18900,
  descricao: null,
  tamanho: null,
  cuidados: null,
  fotoId: null,
  emFalta: false,
  ocasioes: [],
  luz: [],
  cor: null,
  versao: 1,
  criadoEm: '2027-01-10T12:00:00Z',
  ...mais,
})
const ROSAS = produto(1, 'Rosas com mosquitinho')
const VASO = produto(2, 'Orquídea no vaso', { categoria: 'PLANTAS', precoCentavos: 124990 })

const pedido = (numero: number, mais: Partial<PedidoPainel> = {}): PedidoPainel => ({
  id: numero,
  visto: true,
  numero,
  itens: [{ nome: 'Rosas', precoCentavos: 18900, quantidade: 2, subtotalCentavos: 37800, fotoId: null }],
  totalCentavos: 37800,
  dataDesejada: '2027-01-13',
  periodo: null,
  modalidade: 'ENTREGA',
  clube: null,
  status: 'ENVIADO',
  criadoEm: '2027-01-12T17:32:00Z',
  statusEm: '2027-01-12T17:32:00Z',
  ...mais,
})
const pagina = (pedidos: PedidoPainel[], mais: Partial<PedidosPainel> = {}): PedidosPainel => ({
  resumo: { recebidos: 5, vendidos: 1, valorVendidoCentavos: 10000 },
  pedidos,
  temMais: false,
  existePedido: true,
  ...mais,
})
const AGENDA: AgendaPainel = {
  mes: '2027-01',
  vendidoCentavos: 10000,
  esperando: 1,
  dias: ['12', '13', '14', '15', '16', '17', '18'].map((dia) => ({
    data: `2027-01-${dia}`,
    pedidos: dia === '13' ? 1 : 0,
  })),
}
const CLUBE: ClubePainel = {
  ativo: true,
  descontoSemanal: 10,
  descontoQuinzenal: 5,
  tamanhos: [{ tamanho: 'M', nome: 'Média', apoio: null, precoCentavos: 11900 }],
  versao: 3,
}
const lista = (produtos: ProdutoPainel[], mais: object = {}) => [200, { produtos, limite: 300, campoExtra: null, ...mais }] as [number, unknown]
const SEMANA = 'GET /painel/pedidos?dia=2027-01-12&ate=2027-01-18'
const ATENDIMENTO: Atendimento = {
  diasSemana: ['SEG', 'TER'],
  antecedenciaDias: 1,
  horaLimite: '14:00',
  fazRetirada: true,
  fazEntrega: false,
  versao: 4,
  primeiraData: '2027-01-13',
}

type Resposta = [status: number, corpo?: unknown] | 'SEM_REDE' | Promise<[number, unknown?]>
/** Respostas por "MÉTODO /caminho", sem o /api. Função: responde conforme o corpo enviado. */
let servidor: Record<string, Resposta | ((corpo: never) => Resposta)>
let envios: { rota: string; corpo: unknown }[]

const recusa = (status: number, codigo: string, mensagem: string, campos = {}): [number, unknown] => [
  status,
  { codigo, mensagem, campos },
]
const corposDe = (rota: string) => envios.filter((e) => e.rota === rota).map((e) => e.corpo)

beforeEach(() => {
  envios = []
  servidor = {
    'GET /acesso/eu': [200, EU],
    'GET /painel/produtos': lista([ROSAS, VASO]),
    'GET /painel/pedidos/agenda': [200, AGENDA],
    'GET /painel/link': [200, { endereco: 'https://flor.exemplo.com', nome: 'Flor de Exemplo', cidade: null, fotos: [] }],
    [SEMANA]: [200, pagina([pedido(12)])],
    'GET /painel/atendimento': [200, ATENDIMENTO],
    'GET /painel/pedidos/novos': [200, { agora: '2027-01-12T18:00:00Z', naoVistos: 0, ultimoId: 12, pedidos: [] }],
  }
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('scrollBy', vi.fn())
  vi.stubGlobal('fetch', async (caminho: string, { method, body }: RequestInit) => {
    const rota = `${method} ${caminho.replace('/api', '')}`
    const corpo: unknown = typeof body === 'string' ? JSON.parse(body) : body
    envios.push({ rota, corpo })
    const regra = servidor[rota]
    const resposta = await (typeof regra === 'function' ? regra(corpo as never) : regra)
    if (!resposta) throw new Error(`Sem resposta para ${rota}`)
    if (resposta === 'SEM_REDE') throw new TypeError('Failed to fetch')
    return new Response(resposta[1] === undefined ? null : JSON.stringify(resposta[1]), {
      status: resposta[0],
    })
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function abrir(caminho = '/') {
  const cliente = criarClienteDeConsultas()
  ligarAcesso(cliente)
  const roteador = createMemoryRouter(rotas, { initialEntries: [caminho] })
  render(<Aplicacao cliente={cliente} roteador={roteador} />)
  return { cliente, rota: () => roteador.state.location.pathname, ir: (para: string) => act(() => roteador.navigate(para)) }
}
const botao = (name: string | RegExp) => screen.findByRole('button', { name })
const titulo = (name: string) => screen.findByRole('heading', { level: 1, name })

describe('entrar', () => {
  beforeEach(() => {
    servidor['GET /acesso/eu'] = recusa(401, 'NAO_AUTENTICADO', 'x')
  })

  async function preencher(email = 'flor@exemplo.com', senha = 'uma-senha-qualquer') {
    await userEvent.type(await screen.findByLabelText('E-mail'), email)
    await userEvent.type(screen.getByLabelText('Senha'), senha)
    await userEvent.click(await botao('Entrar'))
  }

  it('sem sessão, qualquer rota leva para entrar; com a senha certa, abre os pedidos', async () => {
    servidor['POST /acesso/entrar'] = [200, EU]
    const { rota } = abrir('/pedidos')
    await preencher()
    expect(await titulo('Pedidos')).toBeInTheDocument()
    expect(rota()).toBe('/')
    expect(corposDe('POST /acesso/entrar')).toEqual([
      { email: 'flor@exemplo.com', senha: 'uma-senha-qualquer' },
    ])
  })

  it('campos vazios não saem do navegador e o primeiro recebe o foco', async () => {
    abrir('/entrar')
    await userEvent.click(await botao('Entrar'))
    expect(await screen.findByText('Escreva o seu e-mail.')).toBeInTheDocument()
    expect(screen.getByText('Escreva a sua senha.')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail')).toHaveFocus()
    await userEvent.type(screen.getByLabelText('E-mail'), 'flor')
    expect(screen.queryByText('Escreva o seu e-mail.')).not.toBeInTheDocument()
    expect(corposDe('POST /acesso/entrar')).toEqual([])
  })

  it('senha errada: avisa, apaga a senha e devolve o foco a ela', async () => {
    servidor['POST /acesso/entrar'] = recusa(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha incorretos.')
    abrir('/entrar')
    await preencher()
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.')
    expect(screen.getByLabelText('Senha')).toHaveValue('')
    expect(screen.getByLabelText('Senha')).toHaveFocus()
    expect(screen.getByLabelText('E-mail')).toHaveValue('flor@exemplo.com')
  })

  it('bloqueio e falta de rede mantêm o que foi digitado', async () => {
    servidor['POST /acesso/entrar'] = recusa(429, 'LOGIN_BLOQUEADO', 'Muitas tentativas. Espere 15 minutos e tente de novo.')
    abrir('/entrar')
    await preencher()
    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas tentativas.')
    servidor['POST /acesso/entrar'] = 'SEM_REDE'
    await userEvent.click(await botao('Entrar'))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Sem internet.'))
    expect(screen.getByLabelText('Senha')).toHaveValue('uma-senha-qualquer')
  })

  it('loja suspensa troca o formulário pela mensagem', async () => {
    servidor['POST /acesso/entrar'] = recusa(403, 'LOJA_SUSPENSA', 'x')
    abrir('/entrar')
    await preencher()
    expect(await screen.findByText('O acesso desta loja está suspenso. Fale com o suporte.')).toBeInTheDocument()
    expect(screen.queryByLabelText('E-mail')).not.toBeInTheDocument()
    await userEvent.click(await botao('Voltar'))
    expect(screen.getByLabelText('E-mail')).toBeInTheDocument()
  })
})

describe('sessão', () => {
  it.each([
    [recusa(401, 'NAO_AUTENTICADO', 'x'), 'Sua sessão terminou. Entre de novo.'],
    [recusa(403, 'LOJA_SUSPENSA', 'x'), 'O acesso desta loja está suspenso. Fale com o suporte.'],
  ])('cai no meio do uso: limpa o cache e explica', async (resposta, texto) => {
    const { cliente, rota, ir } = abrir('/produtos')
    await screen.findByText(ROSAS.nome)
    servidor['GET /painel/atendimento'] = resposta
    servidor['GET /acesso/eu'] = resposta
    await ir('/conta')
    expect(await screen.findByText(texto)).toBeInTheDocument()
    expect(rota()).toBe('/entrar')
    expect(cliente.getQueryData(['painel', 'produtos'])).toBeUndefined()
  })

  it('Sair limpa os dados; sem rede, não finge que saiu', async () => {
    servidor['POST /acesso/sair'] = 'SEM_REDE'
    const { cliente, rota } = abrir('/produtos')
    await screen.findByText(ROSAS.nome)
    await userEvent.click(await botao('Sair'))
    expect(await screen.findByText('Não deu para sair. Tente de novo.')).toBeInTheDocument()
    expect(rota()).toBe('/produtos')
    servidor['POST /acesso/sair'] = [204]
    await userEvent.click(await botao('Sair'))
    expect(await titulo('Painel do horto')).toBeInTheDocument()
    expect(cliente.getQueryData(['painel', 'produtos'])).toBeUndefined()
    expect(screen.queryByText('Sua sessão terminou. Entre de novo.')).not.toBeInTheDocument()
  })
})

describe('primeiro acesso', () => {
  beforeEach(() => {
    servidor['GET /acesso/eu'] = [200, { ...EU, trocarSenha: true }]
  })
  async function preencher(atual: string, nova: string, repetida = nova) {
    for (const [rotulo, valor] of [
      ['Senha provisória', atual],
      ['Nova senha', nova],
      ['Repita a nova senha', repetida],
    ] as const) {
      const campo = await screen.findByLabelText(rotulo)
      await userEvent.clear(campo)
      await userEvent.click(campo)
      await userEvent.paste(valor)
    }
    await userEvent.click(await botao('Salvar e entrar'))
  }

  it('segura em qualquer rota até trocar, e depois abre os pedidos', async () => {
    servidor['PUT /acesso/senha'] = recusa(400, 'VALIDACAO', 'x', { senhaAtual: 'x' })
    const { rota } = abrir('/pedidos')
    await titulo('Crie a sua senha')
    expect(rota()).toBe('/trocar-senha')
    expect(screen.getByLabelText('Senha provisória')).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByLabelText('Nova senha')).toHaveAttribute('autocomplete', 'new-password')

    await preencher('provisoria-1', 'flores-do-campo', 'flores-do-canto')
    expect(await screen.findByText('As duas senhas não são iguais.')).toBeInTheDocument()
    expect(corposDe('PUT /acesso/senha')).toEqual([])

    await preencher('errada-errada', 'flores-do-campo')
    expect(await screen.findByText('A senha provisória não confere.')).toBeInTheDocument()

    servidor['PUT /acesso/senha'] = [200, EU]
    await preencher('provisoria-1', 'flores-do-campo')
    expect(await titulo('Pedidos')).toBeInTheDocument()
    expect(corposDe('PUT /acesso/senha').at(-1)).toEqual({
      senhaAtual: 'provisoria-1',
      senhaNova: 'flores-do-campo',
    })
  })
})

it.each([
  ['', 'Escreva a senha.'],
  ['curta', 'Use pelo menos 10 caracteres.'],
  ['ã'.repeat(40), 'Essa senha é longa demais. Use uma menor.'],
  ['provisoria-1', 'Escolha uma senha diferente da atual.'],
])('senha nova recusada: %s', (senhaNova, mensagem) => {
  const { error } = esquemaDaSenha.safeParse({
    senhaAtual: 'provisoria-1',
    senhaNova,
    repetida: senhaNova || 'x',
  })
  expect(error?.issues.find(({ path }) => path[0] === 'senhaNova')?.message).toBe(mensagem)
})

describe('produtos', () => {
  it('busca sem acento e categoria valem juntas', async () => {
    const resto = Array.from({ length: 11 }, (_, i) => produto(i + 20, `Cravo ${i}`))
    servidor['GET /painel/produtos'] = lista([ROSAS, VASO, ...resto])
    abrir('/produtos')
    await userEvent.type(await screen.findByLabelText('Buscar produto'), 'orquidea')
    expect(screen.getByText(VASO.nome)).toBeInTheDocument()
    expect(screen.queryByText(ROSAS.nome)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Vasos' })).not.toBeInTheDocument()
    await userEvent.click(await botao('Buquês'))
    expect(screen.getByText('Nada por aqui. Tente outra palavra ou categoria.')).toBeInTheDocument()
  })

  it('até 12 produtos não tem busca', async () => {
    abrir('/produtos')
    await screen.findByText(ROSAS.nome)
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('"Em falta" muda na hora e volta se falhar', async () => {
    let responder: (resposta: [number, unknown]) => void = () => {}
    servidor['PUT /painel/produtos/1/venda'] = new Promise((pronto) => (responder = pronto))
    abrir('/produtos')
    await userEvent.click(await botao(`Marcar em falta: ${ROSAS.nome}`))
    expect(await botao(`Em falta. Voltar a vender: ${ROSAS.nome}`)).toHaveFocus()
    expect(await screen.findByText(`${ROSAS.nome}: em falta`)).toBeInTheDocument()
    responder(recusa(500, 'ERRO_INTERNO', 'x'))
    expect(await botao(`Marcar em falta: ${ROSAS.nome}`)).toBeInTheDocument()
    expect(await screen.findByText('Não deu para mudar. Tente de novo.')).toBeInTheDocument()
  })

  it('dois toques seguidos que falham voltam ao que o servidor tem', async () => {
    const respostas: (() => void)[] = []
    servidor['PUT /painel/produtos/1/venda'] = () =>
      new Promise((_, falhar) => respostas.push(() => falhar(new TypeError('Failed to fetch'))))
    abrir('/produtos')
    await userEvent.click(await botao(`Marcar em falta: ${ROSAS.nome}`))
    await userEvent.click(await botao(`Em falta. Voltar a vender: ${ROSAS.nome}`))
    expect(corposDe('PUT /painel/produtos/1/venda')).toEqual([{ aVenda: false }])
    respostas[0]?.()
    await waitFor(() => expect(respostas).toHaveLength(2))
    respostas[1]?.()
    await waitFor(() => expect(corposDe('PUT /painel/produtos/1/venda')).toEqual([{ aVenda: false }, { aVenda: true }]))
    await screen.findByText('Não deu para mudar. Tente de novo.')
    expect(await botao(`Marcar em falta: ${ROSAS.nome}`)).toBeInTheDocument()
  })

  describe('preço no cartão', () => {
    const PUT = 'PUT /painel/produtos/1'
    const campoDoPreco = () => screen.findByLabelText<HTMLInputElement>(`Preço de ${ROSAS.nome}, em reais`)
    const escrever = async (texto: string) => {
      const campo = await campoDoPreco()
      await userEvent.clear(campo)
      await userEvent.type(campo, texto)
      return campo
    }
    beforeEach(() => {
      const completo = { ...ROSAS, descricao: 'Com cartão', ocasioes: ['AMOR'], luz: ['CLARO'], cor: 'ROSA' } as const
      servidor['GET /painel/produtos'] = lista([{ ...ROSAS, ...completo, ocasioes: ['AMOR'], luz: ['CLARO'] }])
      servidor[PUT] = (corpo: Partial<ProdutoPainel>) => [200, { ...ROSAS, ...corpo, versao: 2 }]
    })

    it('Enter salva uma vez só, com o produto inteiro e nenhum campo a mais', async () => {
      abrir('/produtos')
      const campo = await escrever('1.249,9{Enter}')
      await userEvent.tab()
      expect(await screen.findByText(/: R\$\s1\.249,90$/)).toBeInTheDocument()
      expect(campo).toHaveValue('1.249,90')
      expect(corposDe(PUT)).toEqual([
        { nome: ROSAS.nome, categoria: 'BUQUES', precoCentavos: 124990, descricao: 'Com cartão', tamanho: null, cuidados: null, fotoId: null, ocasioes: ['AMOR'], luz: ['CLARO'], cor: 'ROSA', versao: 1 },
      ])
    })

    it('sair do campo salva; sem mudança ou com Esc, não envia nada', async () => {
      abrir('/produtos')
      const campo = await escrever('50{Escape}')
      expect(campo).toHaveValue('189,00')
      await escrever('189')
      await userEvent.tab()
      expect(campo).toHaveValue('189,00')
      expect(corposDe(PUT)).toEqual([])
      await escrever('50')
      await userEvent.tab()
      await waitFor(() => expect(corposDe(PUT)).toHaveLength(1))
    })

    it.each([
      ['0', 'Escreva um preço maior que zero.'],
      ['abc', 'Escreva um preço maior que zero.'],
      ['10.000,00', 'O preço vai até R$ 9.999,99.'],
    ])('%s é recusado sem apagar o que foi digitado', async (texto, mensagem) => {
      abrir('/produtos')
      const campo = await escrever(`${texto}{Enter}`)
      expect(campo).toHaveAccessibleDescription(mensagem)
      expect(campo).toHaveValue(texto)
      expect(corposDe(PUT)).toEqual([])
    })

    it('falha de rede e conflito mantêm o texto; Atualizar traz o preço novo', async () => {
      servidor[PUT] = 'SEM_REDE'
      abrir('/produtos')
      const campo = await escrever('50{Enter}')
      expect(await screen.findByText('Sem internet. Tente de novo.')).toBeInTheDocument()
      servidor[PUT] = recusa(409, 'VERSAO_DESATUALIZADA', 'Os dados mudaram. Atualize a página.')
      await userEvent.type(campo, '{Enter}')
      expect(await screen.findByText('Os dados mudaram. Atualize a página.')).toBeInTheDocument()
      expect(campo).toHaveValue('50')
      servidor['GET /painel/produtos'] = lista([{ ...ROSAS, precoCentavos: 7000, versao: 9 }])
      await userEvent.click(await botao(`Atualizar o preço de ${ROSAS.nome}`))
      await waitFor(() => expect(campo).toHaveValue('70,00'))
      servidor[PUT] = (corpo: Partial<ProdutoPainel>) => [200, { ...ROSAS, ...corpo, versao: 10 }]
      await escrever('60{Enter}')
      await waitFor(() => expect(corposDe(PUT).at(-1)).toMatchObject({ precoCentavos: 6000, versao: 9 }))
    })

    it('depois de "Em falta", o preço vai com a versão nova', async () => {
      servidor['PUT /painel/produtos/1/venda'] = [200, { ...ROSAS, emFalta: true, versao: 5 }]
      abrir('/produtos')
      await userEvent.click(await botao(`Marcar em falta: ${ROSAS.nome}`))
      await escrever('50{Enter}')
      await waitFor(() => expect(corposDe(PUT)).toMatchObject([{ versao: 5 }]))
      expect(await botao(`Em falta. Voltar a vender: ${ROSAS.nome}`)).toBeInTheDocument()
    })
  })

  it('no limite, explica em vez de abrir o formulário', async () => {
    servidor['GET /painel/produtos'] = lista([ROSAS], { limite: 1 })
    const { rota } = abrir('/produtos')
    await screen.findByText(ROSAS.nome)
    await userEvent.click(screen.getByRole('link', { name: 'Novo produto' }))
    expect(screen.getByText(/Você chegou ao limite/)).toBeInTheDocument()
    expect(rota()).toBe('/produtos')
  })

  it('erro ao abrir tem Tentar de novo; loja nova tem o convite', async () => {
    servidor['GET /painel/produtos'] = recusa(400, 'REQUISICAO_INVALIDA', 'x')
    abrir('/produtos')
    await screen.findByText('Não deu para carregar')
    servidor['GET /painel/produtos'] = lista([])
    await userEvent.click(await botao('Tentar de novo'))
    expect(await screen.findByText('Nenhum produto ainda')).toBeInTheDocument()
  })
})

describe('produto', () => {
  it('cadastra só com nome e preço', async () => {
    servidor['POST /painel/produtos'] = (corpo: Partial<ProdutoPainel>) => [201, produto(9, 'Tulipas', corpo)]
    const { rota } = abrir('/produtos')
    await screen.findByText(ROSAS.nome)
    await userEvent.click(screen.getByRole('link', { name: 'Novo produto' }))
    await userEvent.type(await screen.findByLabelText('Nome'), ' Tulipas ')
    await userEvent.type(screen.getByLabelText('Preço em reais'), 'R$ 1.249,90')
    await userEvent.click(await botao('Salvar produto'))
    expect(await titulo('Produtos')).toBeInTheDocument()
    expect(rota()).toBe('/produtos')
    expect(screen.getByText('Tulipas')).toBeInTheDocument()
    expect(corposDe('POST /painel/produtos')).toEqual([
      { nome: 'Tulipas', precoCentavos: 124990, categoria: 'BUQUES', descricao: null, tamanho: null, cuidados: null, fotoId: null, ocasioes: [], luz: [], cor: null },
    ])
  })

  it.each([
    ['OCASIOES', 'Para que momento?', 'Minha mãe', { ocasioes: ['AMOR', 'MAE'], luz: ['CLARO'], cor: 'ROSA' }],
    ['LUZ', 'Quanto de luz?', 'Sol de manhã', { ocasioes: ['AMOR'], luz: ['CLARO', 'MANHA'], cor: 'ROSA' }],
    ['COR', 'Qual cor aparece mais?', 'Nenhuma dessas', { ocasioes: ['AMOR'], luz: ['CLARO'], cor: null }],
  ])('campo extra %s: muda só o dele e devolve os outros dois', async (campoExtra, pergunta, opcao, esperado) => {
    const marcado = produto(1, 'Rosas', { ocasioes: ['AMOR'], luz: ['CLARO'], cor: 'ROSA' })
    servidor['GET /painel/produtos'] = lista([marcado], { campoExtra })
    servidor['PUT /painel/produtos/1'] = [200, { ...marcado, versao: 2 }]
    abrir('/produtos/1')
    const grupo = await screen.findByRole('group', { name: pergunta })
    expect(screen.getAllByRole('group')).toHaveLength(1)
    await userEvent.click(within(grupo).getByLabelText(opcao))
    await userEvent.click(await botao('Salvar produto'))
    await titulo('Produtos')
    expect(corposDe('PUT /painel/produtos/1')).toMatchObject([esperado])
  })

  it('sem campo extra, não pergunta nada', async () => {
    abrir('/produtos/novo')
    await screen.findByLabelText('Nome')
    expect(screen.queryByRole('group')).toBeNull()
  })

  it.each([
    ['0', 'Coloque um preço maior que zero, como 89,90.'],
    ['89.90', 'Coloque um preço maior que zero, como 89,90.'],
    ['10.000,00', 'O preço vai até R$ 9.999,99.'],
  ])('preço %s não é enviado', async (preco, texto) => {
    abrir('/produtos/novo')
    await userEvent.type(await screen.findByLabelText('Nome'), 'Tulipas')
    await userEvent.type(screen.getByLabelText('Preço em reais'), preco)
    await userEvent.click(await botao('Salvar produto'))
    expect(await screen.findByText(texto)).toBeInTheDocument()
    expect(screen.getByLabelText('Preço em reais')).toHaveFocus()
    expect(corposDe('POST /painel/produtos')).toEqual([])
  })

  it('recusa do servidor vai para o campo; falha de rede não apaga nada', async () => {
    servidor['POST /painel/produtos'] = recusa(400, 'VALIDACAO', 'x', { precoCentavos: 'Preço recusado.' })
    const { rota } = abrir('/produtos/novo')
    await userEvent.type(await screen.findByLabelText('Nome'), 'Tulipas')
    await userEvent.type(screen.getByLabelText('Preço em reais'), '50')
    await userEvent.type(screen.getByLabelText('Descrição'), 'Cor-de-rosa')
    await userEvent.click(await botao('Salvar produto'))
    const preco = screen.getByLabelText('Preço em reais')
    await waitFor(() => expect(preco).toHaveAccessibleDescription('Preço recusado.'))
    expect(preco).toHaveFocus()

    servidor['POST /painel/produtos'] = 'SEM_REDE'
    await userEvent.click(await botao('Salvar produto'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem internet. O que você escreveu continua aqui.')
    expect(rota()).toBe('/produtos/novo')
    expect(screen.getByLabelText('Nome')).toHaveValue('Tulipas')
    expect(screen.getByLabelText('Descrição')).toHaveValue('Cor-de-rosa')
  })

  it('a foto entra no produto', async () => {
    vi.spyOn(foto, 'reduzirFoto').mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }))
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
    servidor['POST /painel/midia'] = [201, { id: 'foto-1' }]
    servidor['PUT /painel/produtos/1'] = [200, { ...ROSAS, fotoId: 'foto-1', versao: 2 }]
    abrir('/produtos/1')
    await userEvent.upload(await screen.findByLabelText('Foto do produto'), new File(['x'], 'a.jpg', { type: 'image/jpeg' }))
    await screen.findByText('Trocar foto')
    await userEvent.click(await botao('Salvar produto'))
    await titulo('Produtos')
    expect(corposDe('PUT /painel/produtos/1')).toMatchObject([{ fotoId: 'foto-1', versao: 1 }])
  })

  it('conflito: avisa, pergunta antes de trocar e salva com a versão nova', async () => {
    servidor['PUT /painel/produtos/1'] = recusa(409, 'VERSAO_DESATUALIZADA', 'x')
    abrir('/produtos/1')
    const nome = await screen.findByLabelText('Nome')
    await userEvent.type(nome, ' grandes')
    await userEvent.click(await botao('Salvar produto'))
    await screen.findByText('Os dados mudaram. Atualize a página.')
    expect(nome).toHaveValue('Rosas com mosquitinho grandes')

    servidor['GET /painel/produtos'] = lista([{ ...ROSAS, nome: 'Rosas novas', versao: 7 }])
    servidor['PUT /painel/produtos/1'] = [200, { ...ROSAS, versao: 8 }]
    await userEvent.click(await botao('Atualizar'))
    const dialogo = await screen.findByRole('alertdialog', { name: 'Atualizar a página?' })
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Atualizar' }))
    await waitFor(() => expect(nome).toHaveValue('Rosas novas'))
    await userEvent.click(await botao('Salvar produto'))
    await titulo('Produtos')
    expect(corposDe('PUT /painel/produtos/1').at(-1)).toMatchObject({ nome: 'Rosas novas', versao: 7 })
  })

  it('atualização em segundo plano não troca o que está sendo escrito nem a versão', async () => {
    servidor['PUT /painel/produtos/1'] = recusa(409, 'VERSAO_DESATUALIZADA', 'x')
    const { cliente } = abrir('/produtos/1')
    const nome = await screen.findByLabelText('Nome')
    await userEvent.type(nome, '!')
    servidor['GET /painel/produtos'] = lista([{ ...ROSAS, nome: 'Outro', versao: 2 }])
    await act(() => cliente.invalidateQueries())
    expect(nome).toHaveValue('Rosas com mosquitinho!')
    await userEvent.click(await botao('Salvar produto'))
    await screen.findByText('Os dados mudaram. Atualize a página.')
    expect(corposDe('PUT /painel/produtos/1')).toMatchObject([{ versao: 1 }])
  })

  it('excluir pede confirmação e tira da lista', async () => {
    servidor['DELETE /painel/produtos/1'] = [204]
    abrir('/produtos/1')
    await userEvent.click(await botao('Excluir'))
    const dialogo = await screen.findByRole('alertdialog', { name: 'Excluir este produto?' })
    expect(within(dialogo).getByRole('button', { name: 'Voltar' })).toHaveFocus()
    expect(corposDe('DELETE /painel/produtos/1')).toEqual([])
    servidor['GET /painel/produtos'] = lista([VASO])
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Excluir' }))
    await titulo('Produtos')
    expect(screen.queryByText(ROSAS.nome)).not.toBeInTheDocument()
  })

  it('sair com mudança pergunta antes; produto que não existe avisa', async () => {
    const { ir, rota } = abrir('/produtos/novo')
    await userEvent.type(await screen.findByLabelText('Nome'), 'Tulipas')
    await userEvent.click(screen.getByRole('link', { name: /^Pedidos/ }))
    const dialogo = await screen.findByRole('alertdialog', { name: 'Sair sem salvar?' })
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Voltar' }))
    expect(rota()).toBe('/produtos/novo')
    await userEvent.clear(screen.getByLabelText('Nome'))
    await ir('/produtos/99')
    expect(await titulo('Este produto não existe mais')).toBeInTheDocument()
  })
})

describe('pedidos', () => {
  const STATUS = 'PUT /painel/pedidos/12/status'

  it('mostra o mês, os que esperam, os dias e o aviso do WhatsApp', async () => {
    abrir('/')
    const total = await screen.findByRole('region', { name: 'Vendido em janeiro' })
    expect(total).toHaveTextContent('R$ 100,00')
    expect(total).toHaveTextContent('1 pedido espera a sua resposta')
    expect(screen.getByRole('link', { name: 'Pedidos 1 esperando resposta' })).toHaveAttribute('aria-current', 'page')
    // Pedido antigo: sem manhã nem tarde.
    expect(await screen.findByText('Pedido 12. Entregar, dia 13/01')).toBeInTheDocument()
    expect(screen.getByRole('article', { name: '2x Rosas' })).toBeInTheDocument()
    expect(screen.getByText('Os dados de quem comprou estão na conversa do WhatsApp.')).toBeInTheDocument()
  })

  it('assinatura aparece em linha própria; pedido só dela também tem nome', async () => {
    const clube = { tamanho: 'M', ritmo: 'SEMANAL', nome: 'Média', centavos: 42840 } as const
    servidor[SEMANA] = [200, pagina([pedido(12, { clube, periodo: 'MANHA', modalidade: 'RETIRADA' }), pedido(13, { clube, itens: [] })])]
    abrir('/')
    const comItens = await screen.findByRole('article', { name: '2x Rosas' })
    expect(comItens).toHaveTextContent('Assinatura média, toda semana')
    expect(comItens).toHaveTextContent('Pedido 12. Retirar, manhã, dia 13/01')
    expect(screen.getByRole('article', { name: 'Assinatura média, toda semana' })).toBeInTheDocument()
  })

  it('o dia filtra, e tocar de novo limpa', async () => {
    abrir('/')
    await screen.findByText(/^Pedido 12/)
    const livre = await botao(/quinta-feira, 14 de janeiro: Livre/)
    await userEvent.click(livre)
    expect(livre).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: 'Quinta-feira, 14 de janeiro' })).toBeInTheDocument()
    expect(screen.getByText('Dia livre. Bom para fotografar flores novas.')).toBeInTheDocument()
    await userEvent.click(await botao(/13 de janeiro: 1 pedido/))
    expect(screen.getByText(/^Pedido 12/)).toBeInTheDocument()
    await userEvent.click(await botao(/13 de janeiro: 1 pedido/))
    expect(screen.getByRole('heading', { name: 'Próximas entregas' })).toBeInTheDocument()
  })

  it('"Vendi" muda na hora, soma no mês e volta se o servidor recusar', async () => {
    servidor['GET /painel/pedidos/agenda'] = [200, { ...AGENDA, mes: new Date().toISOString().slice(0, 7) }]
    let responder: (resposta: [number, unknown]) => void = () => {}
    servidor[STATUS] = new Promise((pronto) => (responder = pronto))
    abrir('/')
    await userEvent.click(await botao('Vendi'))
    const cartao = screen.getByRole('article', { name: '2x Rosas' })
    expect(await within(cartao).findByText('Vendido')).toBeInTheDocument()
    expect(within(cartao).getByRole('button', { name: 'Desfazer' })).toHaveFocus()
    expect(screen.getByText('Nenhum pedido esperando')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /^Vendido em/ })).toHaveTextContent('R$ 478,00')
    expect(await screen.findByText(/^Mais R\$\s378,00 no mês$/)).toBeInTheDocument()

    responder(recusa(500, 'ERRO_INTERNO', 'x'))
    expect(await within(cartao).findByRole('button', { name: 'Vendi' })).toBeInTheDocument()
    expect(await screen.findByText('Não deu para mudar. Tente de novo.')).toBeInTheDocument()
    expect(screen.getByText('1 pedido espera a sua resposta')).toBeInTheDocument()
    expect(corposDe(STATUS)).toEqual([{ status: 'VENDIDO' }])
  })

  it('"Desfazer" volta a esperar e busca de novo os números', async () => {
    servidor[SEMANA] = [200, pagina([pedido(12, { status: 'NAO_VENDEU' })])]
    servidor[STATUS] = () => {
      servidor[SEMANA] = [200, pagina([pedido(12)])]
      servidor['GET /painel/pedidos/agenda'] = [200, { ...AGENDA, esperando: 4 }]
      return [200, pedido(12)]
    }
    abrir('/')
    await userEvent.click(await botao('Desfazer'))
    expect(await botao('Vendi')).toBeInTheDocument()
    expect(await screen.findByText('4 pedidos esperam a sua resposta')).toBeInTheDocument()
    expect(corposDe(STATUS)).toEqual([{ status: 'ENVIADO' }])
  })

  it('desfazer venda de outro mês não mexe no total deste', () => {
    const antiga = { status: 'VENDIDO', em: '2026-12-31T12:00:00Z' } as const
    const agora = { status: 'ENVIADO', em: '2027-01-12T12:00:00Z' } as const
    expect(agendaComStatus(AGENDA, pedido(12), antiga, agora)).toMatchObject({ vendidoCentavos: 10000, esperando: 2 })
    // 01:00 de 1º de janeiro em UTC ainda é dezembro em São Paulo.
    const naVirada = { status: 'VENDIDO', em: '2027-01-01T01:00:00Z' } as const
    expect(agendaComStatus(AGENDA, pedido(12), naVirada, agora).vendidoCentavos).toBe(10000)
    const nova = { ...naVirada, em: '2027-01-01T03:00:00Z' }
    expect(agendaComStatus(AGENDA, pedido(12), nova, agora).vendidoCentavos).toBe(10000 - 37800)
  })

  it('loja sem nenhum pedido leva para Meu link', async () => {
    servidor[SEMANA] = [200, pagina([], { existePedido: false })]
    abrir('/')
    await screen.findByText(/^Nenhum pedido ainda/)
    await userEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Meu link' }))
    expect(await titulo('Seu link é a sua vitrine')).toBeInTheDocument()
    expect(await screen.findByText('flor.exemplo.com', { selector: 'p' })).toBeInTheDocument()
  })
})

describe('todos os pedidos', () => {
  const LISTA = 'GET /painel/pedidos?periodo=30D'

  it('a mudança acerta os números do período e volta se falhar', async () => {
    servidor[LISTA] = [200, pagina([pedido(12)])]
    let responder: (resposta: [number, unknown]) => void = () => {}
    servidor['PUT /painel/pedidos/12/status'] = new Promise((pronto) => (responder = pronto))
    abrir('/pedidos')
    await userEvent.click(await botao('Vendi'))
    await waitFor(() => expect(screen.getByText('vendidos').nextSibling).toHaveTextContent('2'))
    expect(screen.getByText('em vendas').nextSibling).toHaveTextContent('R$ 478,00')
    expect(screen.getByText('Recebido em 12/01/2027, 14:32')).toBeInTheDocument()
    responder(recusa(500, 'ERRO_INTERNO', 'x'))
    await waitFor(() => expect(screen.getByText('em vendas').nextSibling).toHaveTextContent('R$ 100,00'))
  })

  it('carrega mais a partir do menor número e troca o período', async () => {
    servidor[LISTA] = [200, pagina([pedido(12), pedido(11)], { temMais: true })]
    servidor[`${LISTA}&antesDe=11`] = 'SEM_REDE'
    servidor['GET /painel/pedidos?periodo=7D'] = [200, pagina([])]
    abrir('/pedidos')
    await userEvent.click(await botao('Ver mais pedidos'))
    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toHaveTextContent('Não deu para carregar.')
    expect(screen.getByText(/^Pedido 12/)).toBeInTheDocument()
    servidor[`${LISTA}&antesDe=11`] = [200, pagina([pedido(10)])]
    await userEvent.click(await botao('Ver mais pedidos'))
    expect(await screen.findByText(/^Pedido 10/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ver mais pedidos' })).not.toBeInTheDocument()
    await userEvent.click(await botao('7 dias'))
    expect(await screen.findByText('Nenhum pedido neste período.')).toBeInTheDocument()
  })
})

describe('assinaturas de flores', () => {
  beforeEach(() => {
    servidor['GET /painel/clube'] = [200, CLUBE]
    servidor['GET /painel/pedidos?periodo=TUDO&assinatura=true'] = [200, pagina([])]
  })

  it('a prévia faz a conta do servidor e o envio leva só o que é oferecido', async () => {
    servidor['PUT /painel/clube'] = (corpo: object) => [200, { ...corpo, versao: 4 }]
    abrir('/assinaturas')
    expect(await screen.findByText(/^Toda semana: R\$\s107,10 cada, R\$\s428,40 por mês$/)).toBeInTheDocument()
    expect(screen.getByText(/^A cada 15 dias: R\$\s113,05 cada, R\$\s226,10 por mês$/)).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma assinatura ainda.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('switch', { name: 'Oferecer: Tamanho pequeno' }))
    const pequeno = within(screen.getByRole('group', { name: 'Tamanho pequeno' }))
    expect(pequeno.getByLabelText('Nome')).toHaveValue('Pequena')
    await userEvent.type(pequeno.getByLabelText('Preço por entrega'), '79')
    await userEvent.type(pequeno.getByLabelText('Explicação'), ' Para a mesa ')
    await userEvent.click(await botao('Salvar assinaturas'))
    expect(await screen.findByText('Assinaturas salvas')).toBeInTheDocument()
    expect(corposDe('PUT /painel/clube')).toEqual([
      {
        ativo: true,
        descontoSemanal: 10,
        descontoQuinzenal: 5,
        tamanhos: [
          { tamanho: 'P', nome: 'Pequena', apoio: 'Para a mesa', precoCentavos: 7900 },
          { tamanho: 'M', nome: 'Média', apoio: null, precoCentavos: 11900 },
        ],
        versao: 3,
      },
    ])
  })

  it('mostra todos os erros de uma vez, e nada sai do navegador', async () => {
    servidor['GET /painel/clube'] = [200, { ...CLUBE, ativo: false, tamanhos: [], versao: 0 }]
    abrir('/assinaturas')
    const ligar = await screen.findByRole('switch', { name: 'Oferecer assinatura na loja' })
    expect(screen.getByText('Hoje os clientes não veem esta parte.')).toBeInTheDocument()
    await userEvent.click(ligar)
    const desconto = screen.getByLabelText('Desconto toda semana, em %')
    await userEvent.clear(desconto)
    await userEvent.type(desconto, '31')
    await userEvent.click(await botao('Salvar assinaturas'))
    expect(await screen.findByText('Ofereça pelo menos um tamanho para ligar.')).toBeInTheDocument()
    expect(screen.getByText('Use um número de 0 a 30.')).toBeInTheDocument()
    expect(ligar).toHaveFocus()

    await userEvent.click(screen.getByRole('switch', { name: 'Oferecer: Tamanho grande' }))
    await userEvent.clear(screen.getByLabelText('Nome'))
    await userEvent.type(screen.getByLabelText('Preço por entrega'), '2.000,01')
    await userEvent.click(await botao('Salvar assinaturas'))
    expect(await screen.findByText('Escreva o nome.')).toBeInTheDocument()
    expect(screen.getByText('Escreva um preço entre R$ 1,00 e R$ 2.000,00.')).toBeInTheDocument()
    expect(corposDe('PUT /painel/clube')).toEqual([])
  })

  it('a recusa por posição vai para o tamanho certo; conflito oferece os dados novos', async () => {
    servidor['PUT /painel/clube'] = recusa(400, 'VALIDACAO', 'x', { 'tamanhos[0].precoCentavos': 'Preço recusado.' })
    abrir('/assinaturas')
    const preco = await screen.findByLabelText('Preço por entrega')
    await userEvent.click(await botao('Salvar assinaturas'))
    await waitFor(() => expect(preco).toHaveAccessibleDescription('Preço recusado.'))
    servidor['PUT /painel/clube'] = recusa(409, 'VERSAO_DESATUALIZADA', 'x')
    await userEvent.click(await botao('Salvar assinaturas'))
    servidor['GET /painel/clube'] = [200, { ...CLUBE, descontoSemanal: 20, versao: 8 }]
    await userEvent.click(await botao('Atualizar'))
    await waitFor(() => expect(screen.getByLabelText('Desconto toda semana, em %')).toHaveValue('20'))
  })
})

it('Meu link: copia o endereço inteiro e mostra o perfil', async () => {
  const copiar = vi.spyOn(copia, 'copiar').mockResolvedValueOnce(true).mockResolvedValueOnce(false)
  abrir('/link')
  await userEvent.click(await botao('Copiar link'))
  expect(await screen.findByText('Link copiado')).toBeInTheDocument()
  expect(copiar).toHaveBeenCalledWith('https://flor.exemplo.com')
  await userEvent.click(await botao('Copiar link'))
  expect(await screen.findByText('Copie o endereço ao lado')).toBeInTheDocument()
})

it('nenhuma tela fala do visual da loja', async () => {
  servidor['GET /painel/clube'] = [200, CLUBE]
  servidor['GET /painel/pedidos?periodo=TUDO&assinatura=true'] = [200, pagina([])]
  servidor['GET /painel/pedidos?periodo=30D'] = [200, pagina([])]
  const { ir } = abrir('/')
  for (const rota of ['/', '/pedidos', '/produtos', '/produtos/1', '/assinaturas', '/link', '/conta']) {
    await ir(rota)
    await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeNull())
    expect(document.body.textContent, rota).not.toMatch(/estilo|visual|modelo|\bletra|\bcor(es)?\b|capa\b|logo\b/i)
  }
  expect(screen.getByText('Quer mudar algo na sua loja? Fale com quem cuida do seu site.')).toBeInTheDocument()
})

describe('conta', () => {
  it('confere dias, antecedência e forma de receber; salvo, mostra a data do servidor', async () => {
    servidor['PUT /painel/atendimento'] = (corpo: object) => [200, { ...ATENDIMENTO, ...corpo, versao: 5, primeiraData: '2027-01-14' }]
    abrir('/conta')
    expect(await screen.findByText('quarta, 13/01/2027')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'segunda' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'terça' }))
    expect(screen.getByText('Salve para ver a primeira data.')).toBeInTheDocument()
    const dias = screen.getByLabelText('Antecedência do pedido, em dias')
    await userEvent.clear(dias)
    await userEvent.type(dias, '31')
    await userEvent.click(screen.getByRole('switch', { name: 'Retirar na loja' }))
    await userEvent.click(await botao('Salvar atendimento'))
    expect(await screen.findByText('Marque pelo menos um dia de trabalho.')).toBeInTheDocument()
    expect(screen.getByText('Use um número de 0 a 30.')).toBeInTheDocument()
    expect(screen.getByText('Deixe ligada a retirada, a entrega ou as duas.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'segunda' })).toHaveFocus()

    await userEvent.click(screen.getByRole('checkbox', { name: 'sexta' }))
    await userEvent.clear(dias)
    await userEvent.type(dias, '0')
    await userEvent.click(screen.getByRole('switch', { name: 'Receber em casa' }))
    await userEvent.click(await botao('Salvar atendimento'))
    expect(await screen.findByText('quinta, 14/01/2027')).toBeInTheDocument()
    expect(corposDe('PUT /painel/atendimento')).toEqual([
      { diasSemana: ['SEX'], antecedenciaDias: 0, horaLimite: '14:00', fazRetirada: false, fazEntrega: true, versao: 4 },
    ])
  })
})
