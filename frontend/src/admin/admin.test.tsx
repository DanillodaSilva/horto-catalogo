import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarClienteDeConsultas } from '../api/consultas'
import * as foto from '../api/foto'
import type { Eu, HortoDetalhe, HortoResumo, VisualAdmin } from '../api/tipos'
import { ESTILOS } from '../tema/estilos'
import * as copia from '../util/copiar'
import { Aplicacao } from '../gestao/Aplicacao'
import { rotas } from './rotas'
import { ligarAcesso } from '../gestao/sessao'

// Fluxos inteiros, digitando: em computador lento passam dos 5 s do padrão.
vi.setConfig({ testTimeout: 20_000 })

const EU: Eu = { papel: 'ADMIN', email: 'dono@exemplo.com', trocarSenha: false, loja: null }
// Valor inventado: não é senha de ninguém.
const PROVISORIA = 'abcd-0000-exemplo'

const VISUAL: VisualAdmin = {
  modelo: 'PETALA',
  cores: ESTILOS.PETALA.cores,
  letra: 'GILDA',
  cantos: 14,
  capaId: null,
  logoId: null,
  frase: 'Flores para alegrar o dia',
  apoio: 'Monte sua lista.',
  sobre: null,
  versao: 3,
}
const HORTO: HortoDetalhe = {
  id: 7,
  slug: 'flordeexemplo',
  nome: 'Flor de Exemplo',
  cidade: 'Centro',
  whatsapp: '5500900000001',
  email: 'flor@exemplo.com',
  status: 'ATIVA',
  versao: 2,
  enderecoIncluso: 'http://flordeexemplo.localhost',
  endereco: 'http://flordeexemplo.localhost',
  fazRetirada: true,
  fazEntrega: false,
  diasSemana: ['SEG', 'TER'],
  visual: VISUAL,
  dominio: null,
  produtosPrevia: [],
}
const PENDENTE = {
  dominio: 'horto.test',
  status: 'PENDENTE',
  verificadoEm: null,
  registros: [
    { tipo: 'A', nome: 'horto.test', valor: '192.0.2.10' },
    { tipo: 'CNAME', nome: 'www.horto.test', valor: 'horto.test' },
  ],
} as const

const resumo = (id: number, nome: string, mais: Partial<HortoResumo> = {}): HortoResumo => ({
  id,
  slug: `horto${id}`,
  nome,
  email: `horto${id}@exemplo.com`,
  status: 'ATIVA',
  endereco: `http://horto${id}.localhost`,
  visual: VISUAL,
  produtos: 1,
  pedidos: 0,
  pedidosNoMes: 0,
  vendasNoMes: 0,
  ...mais,
})
const lista = (hortos: HortoResumo[]) => ({
  resumo: { noAr: hortos.length, pausados: 0, pedidosRecebidos: 4, pedidosNoMes: 0, vendasNoMes: 0 },
  hortos,
})

type Resposta = [status: number, corpo?: unknown] | 'SEM_REDE'
/** Respostas por "MÉTODO /caminho", sem o /api. */
let servidor: Record<string, Resposta | (() => Resposta)>
let envios: { rota: string; corpo: unknown }[]

const recusa = (status: number, codigo: string, mensagem: string, campos = {}): Resposta => [
  status,
  { codigo, mensagem, campos },
]
const corposDe = (rota: string) => envios.filter((e) => e.rota === rota).map((e) => e.corpo)

beforeEach(() => {
  envios = []
  servidor = {
    'GET /acesso/eu': [200, EU],
    'GET /admin/hortos': [200, lista([resumo(7, HORTO.nome), resumo(8, 'Horto do Vale')])],
    'GET /admin/hortos/7': [200, HORTO],
  }
  localStorage.clear()
  sessionStorage.clear()
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal('fetch', async (caminho: string, { method, body }: RequestInit) => {
    const rota = `${method} ${caminho.replace('/api', '')}`
    envios.push({ rota, corpo: typeof body === 'string' ? JSON.parse(body) : body })
    const regra = servidor[rota]
    const resposta = typeof regra === 'function' ? regra() : regra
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
  return {
    cliente,
    estado: () => roteador.state.location,
    rota: () => roteador.state.location.pathname,
    ir: (para: string) => act(() => roteador.navigate(para)),
  }
}
const botao = (name: string | RegExp) => screen.findByRole('button', { name })
const titulo = (name: string) => screen.findByRole('heading', { level: 1, name })
const clicar = async (name: string | RegExp) => userEvent.click(await botao(name))
const noDialogo = async (name: string) =>
  userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }))

describe('sessão', () => {
  it('sem sessão vai para entrar; com a senha certa abre os hortos', async () => {
    servidor['GET /acesso/eu'] = recusa(401, 'NAO_AUTENTICADO', 'x')
    servidor['POST /acesso/entrar'] = [200, EU]
    const { rota } = abrir('/hortos/novo')
    await userEvent.type(await screen.findByLabelText('E-mail'), EU.email)
    await userEvent.type(screen.getByLabelText('Senha'), 'uma-senha-qualquer')
    await clicar('Entrar')
    expect(await titulo('Cada horto, uma cara')).toBeInTheDocument()
    expect(rota()).toBe('/')
  })

  it('senha errada: avisa, apaga a senha e devolve o foco a ela', async () => {
    servidor['GET /acesso/eu'] = recusa(401, 'NAO_AUTENTICADO', 'x')
    servidor['POST /acesso/entrar'] = recusa(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha incorretos.')
    abrir('/entrar')
    await userEvent.type(await screen.findByLabelText('E-mail'), EU.email)
    await userEvent.type(screen.getByLabelText('Senha'), 'errada')
    await clicar('Entrar')
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.')
    expect(screen.getByLabelText('Senha')).toHaveValue('')
    expect(screen.getByLabelText('Senha')).toHaveFocus()
  })

  it('sessão vencida explica e limpa o cache', async () => {
    servidor['GET /admin/hortos'] = () => {
      servidor['GET /acesso/eu'] = recusa(401, 'NAO_AUTENTICADO', 'x')
      return recusa(401, 'NAO_AUTENTICADO', 'x')
    }
    const { rota } = abrir('/')
    expect(await screen.findByText('Sua sessão terminou. Entre de novo.')).toBeInTheDocument()
    expect(rota()).toBe('/entrar')
  })

  it('Sair volta para entrar', async () => {
    servidor['POST /acesso/sair'] = [204]
    const { rota } = abrir('/')
    await clicar('Sair')
    await waitFor(() => expect(rota()).toBe('/entrar'))
  })

  it('rota desconhecida', async () => {
    abrir('/nada')
    expect(await titulo('Página não encontrada')).toBeInTheDocument()
  })
})

describe('hortos', () => {
  it('pausa só depois de confirmar e acerta os números', async () => {
    servidor['PUT /admin/hortos/7/status'] = 'SEM_REDE'
    abrir('/')
    await clicar('Pausar: Flor de Exemplo')
    expect(corposDe('PUT /admin/hortos/7/status')).toEqual([])
    await noDialogo('Pausar')
    expect(await screen.findByText('Sem internet. Confira a conexão.')).toBeInTheDocument()

    servidor['PUT /admin/hortos/7/status'] = [200, resumo(7, HORTO.nome, { status: 'PAUSADA' })]
    await noDialogo('Pausar')
    expect(await screen.findByText('Flor de Exemplo está pausada')).toBeInTheDocument()
    expect(corposDe('PUT /admin/hortos/7/status').at(-1)).toEqual({ status: 'PAUSADA' })
    expect(screen.getByText('Pausada')).toBeInTheDocument()
    expect(screen.getByText('loja no ar').nextSibling).toHaveTextContent('1')
    expect(await botao('Reativar: Flor de Exemplo')).toBeInTheDocument()
  })

  it('soma o mês e desenha cada loja com a frase e a capa dela', async () => {
    const visual = { ...VISUAL, frase: 'Só flores do dia', capaId: 'capa-7' }
    servidor['GET /admin/hortos'] = [
      200,
      {
        resumo: { noAr: 1, pausados: 1, pedidosRecebidos: 90, pedidosNoMes: 31, vendasNoMes: 18 },
        hortos: [
          resumo(7, HORTO.nome, { visual, pedidosNoMes: 30, vendasNoMes: 1 }),
          resumo(8, 'Horto do Vale', { status: 'PAUSADA', pedidosNoMes: 1 }),
        ],
      },
    ]
    abrir('/')
    const cartao = (await screen.findByRole('heading', { level: 2, name: HORTO.nome })).closest('li')
    expect(cartao).toHaveTextContent('Só flores do dia')
    expect(cartao?.querySelector('img')).toHaveAttribute('src', '/midia/capa-7/media')
    expect(cartao).toHaveTextContent('30 pedidos1 venda')
    expect(screen.getByText('loja no ar').nextSibling).toHaveTextContent('1')
    expect(screen.getByText('pedidos no mês').nextSibling).toHaveTextContent('31')
    expect(screen.getByText('vendas confirmadas').nextSibling).toHaveTextContent('18')
    // Sem a capa, entra o desenho.
    fireEvent.error(cartao?.querySelector('img') as Element)
    expect(cartao?.querySelector('img')).toBeNull()
  })

  it('busca aparece com mais de 6, sem acento nem maiúscula', async () => {
    const nomes = ['Acácias', 'Bromélia', 'Cravo', 'Dália', 'Érica', 'Flox', 'Gérbera']
    servidor['GET /admin/hortos'] = [200, lista(nomes.map((nome, i) => resumo(i + 1, nome)))]
    abrir('/')
    const busca = await screen.findByRole('searchbox', { name: 'Buscar horto' })
    await userEvent.type(busca, 'ACAC')
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1)
    await userEvent.type(busca, 'zzz')
    expect(screen.getByText('Nenhum horto com esse nome.')).toBeInTheDocument()
  })

  it('até 6 não tem busca; vazio e erro têm saída', async () => {
    servidor['GET /admin/hortos'] = recusa(404, 'NAO_ENCONTRADO', 'x')
    abrir('/')
    expect(await screen.findByText('Não deu para carregar')).toBeInTheDocument()
    servidor['GET /admin/hortos'] = [200, lista([])]
    await clicar('Tentar de novo')
    expect(await screen.findByText('Nenhum horto ainda')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })
})

describe('novo horto e acesso', () => {
  async function preencher() {
    await userEvent.type(await screen.findByLabelText('Nome do horto'), 'Horto das Acácias')
    await userEvent.type(screen.getByLabelText('WhatsApp que recebe os pedidos'), '(00) 90000-0009')
    await userEvent.type(screen.getByLabelText('E-mail do login do horto'), 'dono@exemplo.com')
  }

  it('sugere o endereço pelo nome até a pessoa mexer nele', async () => {
    abrir('/hortos/novo')
    const nome = await screen.findByLabelText('Nome do horto')
    const endereco = screen.getByLabelText('Endereço do site')
    expect(screen.getByText(/^nomedohorto\./)).toBeInTheDocument()
    await userEvent.type(nome, 'Horto das Acácias')
    expect(endereco).toHaveValue('hortodasacacias')
    expect(screen.getByText(/^hortodasacacias\./)).toBeInTheDocument()
    await userEvent.clear(endereco)
    await userEvent.type(endereco, 'Meu Hórto!')
    expect(endereco).toHaveValue('meuhorto')
    await userEvent.type(nome, ' Novas')
    expect(endereco).toHaveValue('meuhorto')
  })

  it('campos vazios não saem; recusa do servidor vai para o campo', async () => {
    abrir('/hortos/novo')
    await clicar('Criar horto')
    expect(await screen.findByText('Escreva o nome do horto.')).toBeInTheDocument()
    expect(screen.getByText('Coloque o número com DDD.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome do horto')).toHaveFocus()
    expect(corposDe('POST /admin/hortos')).toEqual([])

    await preencher()
    servidor['POST /admin/hortos'] = recusa(400, 'VALIDACAO', 'x', {
      slug: 'Este endereço já está em uso. Escolha outro.',
    })
    await clicar('Criar horto')
    expect(await screen.findByText('Este endereço já está em uso. Escolha outro.')).toBeInTheDocument()
    expect(screen.getByLabelText('Endereço do site')).toHaveFocus()
  })

  async function criar() {
    servidor['POST /admin/hortos'] = [201, { horto: HORTO, senhaProvisoria: PROVISORIA }]
    const tela = abrir('/hortos/novo')
    await preencher()
    await clicar('Criar horto')
    await titulo('Flor de Exemplo está criado')
    return tela
  }

  it('a senha fica só na memória e some ao sair da tela', async () => {
    const { estado, rota, ir, cliente } = await criar()
    expect(corposDe('POST /admin/hortos')).toEqual([
      expect.objectContaining({
        nome: 'Horto das Acácias',
        cidade: null,
        whatsapp: '5500900000009',
        slug: 'hortodasacacias',
        modelo: 'PETALA',
        cores: ESTILOS.PETALA.cores,
      }),
    ])
    expect(Object.keys(corposDe('POST /admin/hortos')[0] as object).sort()).toEqual(
      ['cidade', 'cores', 'email', 'modelo', 'nome', 'slug', 'whatsapp'],
    )
    expect(rota()).toBe('/hortos/7/criado')
    expect(screen.getByText(PROVISORIA)).toBeInTheDocument()
    expect(JSON.stringify(estado())).not.toContain(PROVISORIA)
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain(PROVISORIA)

    await userEvent.click(screen.getByRole('link', { name: 'Hortos' }))
    expect(await screen.findByText('Você já guardou a senha?')).toBeInTheDocument()
    await noDialogo('Voltar')
    expect(rota()).toBe('/hortos/7/criado')
    await userEvent.click(screen.getByRole('link', { name: 'Hortos' }))
    await noDialogo('Já guardei')
    await titulo('Cada horto, uma cara')
    const guardado = JSON.stringify(cliente.getQueryCache().getAll().map(({ state }) => state.data))
    expect(guardado).not.toContain(PROVISORIA)

    await ir('/hortos/7/criado')
    expect(await screen.findByText(/A senha não aparece de novo/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dados e acesso' })).toHaveAttribute('href', '/hortos/7/dados')
  })

  it('escolhe entre os seis estilos, e a loja nasce com as cores dele', async () => {
    servidor['POST /admin/hortos'] = [201, { horto: HORTO, senhaProvisoria: PROVISORIA }]
    abrir('/hortos/novo')
    const estilos = within(await screen.findByRole('group', { name: 'Estilo' }))
    expect(estilos.getAllByRole('radio')).toHaveLength(6)
    await userEvent.click(estilos.getByRole('radio', { name: 'Divertido' }))
    await preencher()
    await clicar('Criar horto')
    await titulo('Flor de Exemplo está criado')
    expect(corposDe('POST /admin/hortos')).toMatchObject([{ modelo: 'RODA', cores: ESTILOS.RODA.cores }])
  })

  it('depois de copiar o acesso, sai sem perguntar', async () => {
    const copiar = vi.spyOn(copia, 'copiar').mockResolvedValue(true)
    const { rota } = await criar()
    await clicar('Copiar acesso')
    expect(copiar.mock.calls[0]?.[0]).toBe(
      [
        'Acesso do Flor de Exemplo',
        '',
        `Painel: http://painel.${location.host}`,
        'Login: flor@exemplo.com',
        `Senha provisória: ${PROVISORIA}`,
        '',
        'Link da loja: http://flordeexemplo.localhost',
        'No primeiro acesso, o sistema pede uma senha nova.',
      ].join('\n'),
    )
    await userEvent.click(screen.getByRole('link', { name: 'Hortos' }))
    await titulo('Cada horto, uma cara')
    expect(rota()).toBe('/')
  })

  it('dados: conflito não apaga o que foi escrito; nova senha pede confirmação', async () => {
    servidor['PUT /admin/hortos/7'] = recusa(409, 'VERSAO_DESATUALIZADA', 'x')
    servidor['POST /admin/hortos/7/senha'] = [200, { senhaProvisoria: PROVISORIA }]
    abrir('/hortos/7/dados')
    const nome = await screen.findByLabelText('Nome do horto')
    expect(screen.getByLabelText('WhatsApp que recebe os pedidos')).toHaveValue('(00) 90000-0001')
    await userEvent.type(nome, ' Nova')
    await clicar('Salvar dados')
    expect(await screen.findByText(/Os dados mudaram/)).toBeInTheDocument()
    expect(nome).toHaveValue('Flor de Exemplo Nova')
    expect(corposDe('PUT /admin/hortos/7')).toEqual([expect.objectContaining({ versao: 2 })])

    servidor['GET /admin/hortos/7'] = [200, { ...HORTO, nome: 'Outro Nome', versao: 3 }]
    await clicar('Atualizar')
    await noDialogo('Atualizar')
    await waitFor(() => expect(nome).toHaveValue('Outro Nome'))

    await clicar('Gerar nova senha provisória')
    expect(corposDe('POST /admin/hortos/7/senha')).toEqual([])
    await noDialogo('Gerar senha')
    expect(await screen.findByText(PROVISORIA)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Hortos' }))
    expect(await screen.findByText('Você já guardou a senha?')).toBeInTheDocument()
  })
})

describe('visual', () => {
  /** A página dentro do quadro da prévia. */
  const previa = () => {
    const quadro = screen.getByTitle<HTMLIFrameElement>('Prévia da loja').contentDocument
    return quadro?.documentElement as HTMLElement
  }

  it('a prévia acompanha, salva com a versão e fica na tela', async () => {
    abrir('/hortos/7/visual')
    const frase = await screen.findByLabelText('Frase da abertura')
    expect(screen.getByText('Com produtos de exemplo')).toBeInTheDocument()
    await waitFor(() => expect(previa()).toHaveTextContent('Rosas com mosquitinho'))
    const salvar = await botao('Salvar visual')
    expect(salvar).toBeDisabled()

    await userEvent.clear(frase)
    await userEvent.type(frase, 'Buquês do dia')
    expect(previa()).toHaveTextContent('Buquês do dia')
    await clicar('Mata')
    await userEvent.click(screen.getByRole('radio', { name: 'Quicksand' }))
    fireEvent.change(screen.getByLabelText('Cantos'), { target: { value: '4' } })
    expect(previa().style.getPropertyValue('--botao')).toBe(ESTILOS.MATA.cores.botao)
    expect(previa().style.getPropertyValue('--cantos')).toBe('4px')

    servidor['PUT /admin/hortos/7/visual'] = 'SEM_REDE'
    await userEvent.click(salvar)
    expect(await screen.findByText('Sem internet. O que você escreveu continua aqui.')).toBeInTheDocument()
    expect(frase).toHaveValue('Buquês do dia')

    servidor['PUT /admin/hortos/7/visual'] = [
      200,
      { ...VISUAL, frase: 'Buquês do dia', letra: 'QUICKSAND', versao: 4 },
    ]
    await userEvent.click(salvar)
    expect(await screen.findByText('Visual salvo')).toBeInTheDocument()
    expect(corposDe('PUT /admin/hortos/7/visual').at(-1)).toMatchObject({
      frase: 'Buquês do dia',
      letra: 'QUICKSAND',
      cantos: 4,
      sobre: null,
      versao: 3,
    })
    expect(salvar).toBeDisabled()
  })

  it('trocar o estilo pergunta; "Manter as minhas" só troca o estilo', async () => {
    servidor['PUT /admin/hortos/7/visual'] = [200, { ...VISUAL, modelo: 'MATA', versao: 4 }]
    abrir('/hortos/7/visual')
    await userEvent.click(await screen.findByRole('radio', { name: 'Mata e plantas' }))
    expect(await screen.findByText('Usar as cores e a letra deste estilo?')).toBeInTheDocument()
    await noDialogo('Manter as minhas')
    await clicar('Salvar visual')
    await screen.findByText('Visual salvo')
    const { versao, ...resto } = VISUAL
    expect(corposDe('PUT /admin/hortos/7/visual')).toEqual([{ ...resto, modelo: 'MATA', versao }])
  })

  it('"Usar as do estilo" traz cores, letra e cantos', async () => {
    abrir('/hortos/7/visual')
    await userEvent.click(await screen.findByRole('radio', { name: 'Noite e neon' }))
    await noDialogo('Usar as do estilo')
    expect(screen.getByRole('button', { name: 'Noite' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('radio', { name: 'Tilt Neon' })).toBeChecked()
    expect(screen.getByLabelText('Cantos')).toHaveValue(String(ESTILOS.NOITE.cantos))
    expect(screen.getByText(/o letreiro mostra o nome da loja/)).toBeInTheDocument()
  })

  it('a prévia troca entre celular e computador', async () => {
    abrir('/hortos/7/visual')
    const largura = () => screen.getByTitle('Prévia da loja').style.width
    expect(await botao('Celular')).toHaveAttribute('aria-pressed', 'true')
    expect(largura()).toBe('390px')
    await clicar('Computador')
    expect(largura()).toBe('1280px')
    await waitFor(() => expect(previa()).toHaveTextContent('Rosas com mosquitinho'))
  })

  it('contraste: abaixo de 4,5 avisa e não deixa salvar', async () => {
    abrir('/hortos/7/visual')
    const precos = await screen.findByLabelText('Botão com o mouse')
    expect(screen.getByText('Leitura boa em textos, botões e títulos.')).toBeInTheDocument()
    fireEvent.change(precos, { target: { value: '#8a8a8a' } })
    expect(screen.getByText(/os links nos cartões ficam difíceis de ler\. Mude "Botão com o mouse"\./)).toBeInTheDocument()
    expect(await botao('Salvar visual')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Vinho' })).toHaveAttribute('aria-pressed', 'false')

    fireEvent.change(precos, { target: { value: ESTILOS.PETALA.cores.preco } })
    expect(screen.getByRole('button', { name: 'Vinho' })).toHaveAttribute('aria-pressed', 'true')
    expect(await botao('Descartar')).toBeDisabled()
  })

  it('Descartar volta ao salvo; sair com mudança pergunta', async () => {
    const { rota } = abrir('/hortos/7/visual')
    const frase = await screen.findByLabelText('Frase da abertura')
    await userEvent.type(frase, '!')
    await userEvent.click(screen.getByRole('link', { name: 'Hortos' }))
    expect(await screen.findByText('Sair sem salvar?')).toBeInTheDocument()
    await noDialogo('Voltar')
    expect(rota()).toBe('/hortos/7/visual')
    await clicar('Descartar')
    expect(frase).toHaveValue(VISUAL.frase)
    await userEvent.click(screen.getByRole('link', { name: 'Hortos' }))
    expect(await titulo('Cada horto, uma cara')).toBeInTheDocument()
  })

  it('capa enviada entra na prévia e pode ser tirada', async () => {
    vi.spyOn(foto, 'reduzirFoto').mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }))
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }))
    servidor['POST /admin/hortos/7/midia'] = [201, { id: 'nova-capa' }]
    abrir('/hortos/7/visual')
    await userEvent.upload(
      await screen.findByLabelText('Escolher capa'),
      new File(['x'], 'capa.jpg', { type: 'image/jpeg' }),
    )
    await waitFor(() =>
      expect(previa().querySelector('img[src="/midia/nova-capa/pequena"]')).not.toBeNull(),
    )
    await clicar('Tirar capa')
    expect(previa().querySelector('img')).toBeNull()
  })

  it('domínio: salva sem perder o rascunho, verifica e remove', async () => {
    abrir('/hortos/7/visual')
    await userEvent.type(await screen.findByLabelText('Frase da abertura'), '!')
    servidor['PUT /admin/hortos/7/dominio'] = recusa(400, 'VALIDACAO', 'x', {
      dominio: 'Outro horto já usa este domínio.',
    })
    await userEvent.type(screen.getByLabelText('Domínio'), 'horto.test')
    await clicar('Salvar domínio')
    expect(await screen.findByText('Outro horto já usa este domínio.')).toBeInTheDocument()

    const resposta = { dominio: PENDENTE, endereco: HORTO.endereco, verificacao: null }
    servidor['PUT /admin/hortos/7/dominio'] = [200, resposta]
    await clicar('Salvar domínio')
    expect(await screen.findByText('Pendente')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copiar 192.0.2.10' })).toBeInTheDocument()
    expect(screen.getByLabelText('Frase da abertura')).toHaveValue(`${VISUAL.frase}!`)

    servidor['POST /admin/hortos/7/dominio/verificar'] = [
      200,
      { ...resposta, verificacao: { situacao: 'OUTRO_DESTINO', encontrados: ['198.51.100.7'] } },
    ]
    await clicar('Verificar agora')
    expect(
      await screen.findByText(
        'O domínio aponta para 198.51.100.7. Falta trocar o registro A para 192.0.2.10.',
      ),
    ).toBeInTheDocument()

    servidor['POST /admin/hortos/7/dominio/verificar'] = [
      200,
      {
        dominio: { ...PENDENTE, status: 'ATIVO', verificadoEm: '2027-01-12T17:32:00Z' },
        endereco: 'http://horto.test',
        verificacao: { situacao: 'ATIVO', encontrados: ['192.0.2.10'] },
      },
    ]
    await clicar('Verificar agora')
    expect(await screen.findByText('Domínio ativo')).toBeInTheDocument()
    expect(screen.getByText('Verificado em 12/01/2027, 14:32.')).toBeInTheDocument()

    servidor['DELETE /admin/hortos/7/dominio'] = [
      200,
      { dominio: null, endereco: HORTO.endereco, verificacao: null },
    ]
    await clicar('Remover domínio')
    await noDialogo('Remover')
    expect(await screen.findByText('Domínio removido')).toBeInTheDocument()
    expect(screen.getByLabelText('Domínio')).toBeInTheDocument()
  })

  it.each(['/hortos/99/visual', '/hortos/abc/dados'])('%s: horto que não existe', async (caminho) => {
    servidor['GET /admin/hortos/99'] = recusa(404, 'NAO_ENCONTRADO', 'x')
    abrir(caminho)
    expect(await titulo('Este horto não existe')).toBeInTheDocument()
  })
})
