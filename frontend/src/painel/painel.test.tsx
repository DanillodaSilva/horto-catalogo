import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarClienteDeConsultas } from '../api/consultas'
import * as foto from '../api/foto'
import type { Atendimento, Eu, PedidoPainel, PedidosPainel, ProdutoPainel } from '../api/tipos'
import { Aplicacao } from '../gestao/Aplicacao'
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
    'GET /painel/produtos': [200, { produtos: [ROSAS, VASO], limite: 300 }],
    'GET /painel/atendimento': [200, ATENDIMENTO],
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

  it('sem sessão, qualquer rota leva para entrar; com a senha certa, abre os produtos', async () => {
    servidor['POST /acesso/entrar'] = [200, EU]
    const { rota } = abrir('/pedidos')
    await preencher()
    expect(await titulo('Meus produtos')).toBeInTheDocument()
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
    const { cliente, rota, ir } = abrir('/')
    await screen.findByText(ROSAS.nome)
    servidor['GET /painel/atendimento'] = resposta
    await ir('/conta')
    expect(await screen.findByText(texto)).toBeInTheDocument()
    expect(rota()).toBe('/entrar')
    expect(cliente.getQueryData(['painel', 'produtos'])).toBeUndefined()
  })

  it('Sair limpa os dados; sem rede, não finge que saiu', async () => {
    servidor['POST /acesso/sair'] = 'SEM_REDE'
    const { cliente, rota } = abrir('/')
    await screen.findByText(ROSAS.nome)
    await userEvent.click(await botao('Sair'))
    expect(await screen.findByText('Não deu para sair. Tente de novo.')).toBeInTheDocument()
    expect(rota()).toBe('/')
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

  it('segura em qualquer rota até trocar, e depois abre os produtos', async () => {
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
    expect(await titulo('Meus produtos')).toBeInTheDocument()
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

describe('meus produtos', () => {
  it('busca sem acento e categoria valem juntas', async () => {
    abrir('/')
    await userEvent.type(await screen.findByLabelText('Buscar produto'), 'orquidea')
    expect(screen.getByText(VASO.nome)).toBeInTheDocument()
    expect(screen.queryByText(ROSAS.nome)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Vasos' })).not.toBeInTheDocument()
    await userEvent.click(await botao('Buquês'))
    expect(screen.getByText('Nada por aqui. Tente outra palavra ou categoria.')).toBeInTheDocument()
  })

  it('a chave muda na hora e volta se falhar', async () => {
    let responder: (resposta: [number, unknown]) => void = () => {}
    servidor['PUT /painel/produtos/1/venda'] = new Promise((pronto) => (responder = pronto))
    abrir('/')
    const chave = await screen.findByRole('switch', { name: `À venda: ${ROSAS.nome}` })
    await userEvent.click(chave)
    expect(chave).not.toBeChecked()
    expect(screen.getByText('Em falta')).toBeInTheDocument()
    expect(await screen.findByText(`${ROSAS.nome}: em falta`)).toBeInTheDocument()
    responder(recusa(500, 'ERRO_INTERNO', 'x'))
    await waitFor(() => expect(chave).toBeChecked())
    expect(await screen.findByText('Não deu para mudar. Tente de novo.')).toBeInTheDocument()
  })

  it('dois toques seguidos que falham voltam ao que o servidor tem', async () => {
    const respostas: (() => void)[] = []
    servidor['PUT /painel/produtos/1/venda'] = () =>
      new Promise((_, falhar) => respostas.push(() => falhar(new TypeError('Failed to fetch'))))
    abrir('/')
    const chave = await screen.findByRole('switch', { name: `À venda: ${ROSAS.nome}` })
    await userEvent.click(chave)
    await userEvent.click(chave)
    expect(corposDe('PUT /painel/produtos/1/venda')).toEqual([{ aVenda: false }])
    respostas[0]?.()
    await waitFor(() => expect(respostas).toHaveLength(2))
    respostas[1]?.()
    await waitFor(() => expect(corposDe('PUT /painel/produtos/1/venda')).toEqual([{ aVenda: false }, { aVenda: true }]))
    await screen.findByText('Não deu para mudar. Tente de novo.')
    expect(chave).toBeChecked()
  })

  it('no limite, explica em vez de abrir o formulário', async () => {
    servidor['GET /painel/produtos'] = [200, { produtos: [ROSAS], limite: 1 }]
    const { rota } = abrir('/')
    await screen.findByText(ROSAS.nome)
    await userEvent.click(screen.getByRole('link', { name: 'Novo produto' }))
    expect(screen.getByText(/Você chegou ao limite/)).toBeInTheDocument()
    expect(rota()).toBe('/')
  })

  it('erro ao abrir tem Tentar de novo; loja nova tem o convite', async () => {
    servidor['GET /painel/produtos'] = recusa(400, 'REQUISICAO_INVALIDA', 'x')
    abrir('/')
    await screen.findByText('Não deu para carregar')
    servidor['GET /painel/produtos'] = [200, { produtos: [], limite: 300 }]
    await userEvent.click(await botao('Tentar de novo'))
    expect(await screen.findByText('Nenhum produto ainda')).toBeInTheDocument()
  })
})

describe('produto', () => {
  it('cadastra só com nome e preço', async () => {
    servidor['POST /painel/produtos'] = (corpo: Partial<ProdutoPainel>) => [201, produto(9, 'Tulipas', corpo)]
    const { rota } = abrir('/')
    await screen.findByText(ROSAS.nome)
    await userEvent.click(screen.getByRole('link', { name: 'Novo produto' }))
    await userEvent.type(await screen.findByLabelText('Nome'), ' Tulipas ')
    await userEvent.type(screen.getByLabelText('Preço em reais'), 'R$ 1.249,90')
    await userEvent.click(await botao('Salvar produto'))
    expect(await titulo('Meus produtos')).toBeInTheDocument()
    expect(rota()).toBe('/')
    expect(screen.getByText('Tulipas')).toBeInTheDocument()
    expect(corposDe('POST /painel/produtos')).toEqual([
      { nome: 'Tulipas', precoCentavos: 124990, categoria: 'BUQUES', descricao: null, tamanho: null, cuidados: null, fotoId: null, ocasioes: [], luz: [], cor: null },
    ])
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
    await titulo('Meus produtos')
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

    servidor['GET /painel/produtos'] = [200, { produtos: [{ ...ROSAS, nome: 'Rosas novas', versao: 7 }], limite: 300 }]
    servidor['PUT /painel/produtos/1'] = [200, { ...ROSAS, versao: 8 }]
    await userEvent.click(await botao('Atualizar'))
    const dialogo = await screen.findByRole('alertdialog', { name: 'Atualizar a página?' })
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Atualizar' }))
    await waitFor(() => expect(nome).toHaveValue('Rosas novas'))
    await userEvent.click(await botao('Salvar produto'))
    await titulo('Meus produtos')
    expect(corposDe('PUT /painel/produtos/1').at(-1)).toMatchObject({ nome: 'Rosas novas', versao: 7 })
  })

  it('atualização em segundo plano não troca o que está sendo escrito nem a versão', async () => {
    servidor['PUT /painel/produtos/1'] = recusa(409, 'VERSAO_DESATUALIZADA', 'x')
    const { cliente } = abrir('/produtos/1')
    const nome = await screen.findByLabelText('Nome')
    await userEvent.type(nome, '!')
    servidor['GET /painel/produtos'] = [200, { produtos: [{ ...ROSAS, nome: 'Outro', versao: 2 }], limite: 300 }]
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
    servidor['GET /painel/produtos'] = [200, { produtos: [VASO], limite: 300 }]
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Excluir' }))
    await titulo('Meus produtos')
    expect(screen.queryByText(ROSAS.nome)).not.toBeInTheDocument()
  })

  it('sair com mudança pergunta antes; produto que não existe avisa', async () => {
    const { ir, rota } = abrir('/produtos/novo')
    await userEvent.type(await screen.findByLabelText('Nome'), 'Tulipas')
    await userEvent.click(screen.getByRole('link', { name: 'Pedidos' }))
    const dialogo = await screen.findByRole('alertdialog', { name: 'Sair sem salvar?' })
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Voltar' }))
    expect(rota()).toBe('/produtos/novo')
    await userEvent.clear(screen.getByLabelText('Nome'))
    await ir('/produtos/99')
    expect(await titulo('Este produto não existe mais')).toBeInTheDocument()
  })
})

describe('pedidos', () => {
  const LISTA = 'GET /painel/pedidos?periodo=30D'

  it('marcar vendido muda o selo e o resumo na hora, e volta se falhar', async () => {
    servidor[LISTA] = [200, pagina([pedido(12)])]
    let responder: (resposta: [number, unknown]) => void = () => {}
    servidor['PUT /painel/pedidos/12/status'] = new Promise((pronto) => (responder = pronto))
    abrir('/pedidos')
    await userEvent.click(await botao('Marcar vendido'))
    const cartao = screen.getByRole('article', { name: 'Pedido 12' })
    expect(within(cartao).getByText('Vendido')).toBeInTheDocument()
    expect(screen.getByText('vendidos').nextSibling).toHaveTextContent('2')
    expect(screen.getByText('em vendas').nextSibling).toHaveTextContent('R$ 478,00')
    expect(screen.queryByRole('button', { name: 'Marcar vendido' })).not.toBeInTheDocument()

    responder(recusa(500, 'ERRO_INTERNO', 'x'))
    expect(await within(cartao).findByText('Enviado')).toBeInTheDocument()
    expect(screen.getByText('em vendas').nextSibling).toHaveTextContent('R$ 100,00')
  })

  it('dá para corrigir, e a soma do servidor é buscada de novo', async () => {
    servidor[LISTA] = [200, pagina([pedido(12, { status: 'VENDIDO' })])]
    servidor['PUT /painel/pedidos/12/status'] = () => {
      servidor[LISTA] = [200, pagina([pedido(12, { status: 'NAO_VENDEU' })], { resumo: { recebidos: 6, vendidos: 0, valorVendidoCentavos: 0 } })]
      return [200, pedido(12, { status: 'NAO_VENDEU' })]
    }
    abrir('/pedidos')
    await userEvent.click(await botao('Não vendeu'))
    await waitFor(() => expect(screen.getByText('recebidos').nextSibling).toHaveTextContent('6'))
    expect(corposDe('PUT /painel/pedidos/12/status')).toEqual([{ status: 'NAO_VENDEU' }])
    expect(await botao('Marcar vendido')).toBeInTheDocument()
  })

  it('carrega mais a partir do menor número e troca o período', async () => {
    servidor[LISTA] = [200, pagina([pedido(12), pedido(11)], { temMais: true })]
    servidor[`${LISTA}&antesDe=11`] = 'SEM_REDE'
    servidor['GET /painel/pedidos?periodo=7D'] = [200, pagina([])]
    abrir('/pedidos')
    await userEvent.click(await botao('Ver mais pedidos'))
    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toHaveTextContent('Não deu para carregar.')
    expect(screen.getByText('Pedido 12')).toBeInTheDocument()
    servidor[`${LISTA}&antesDe=11`] = [200, pagina([pedido(10)])]
    await userEvent.click(await botao('Ver mais pedidos'))
    expect(await screen.findByText('Pedido 10')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ver mais pedidos' })).not.toBeInTheDocument()
    await userEvent.click(await botao('7 dias'))
    expect(await screen.findByText('Nenhum pedido neste período.')).toBeInTheDocument()
  })
})

describe('minha conta', () => {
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
