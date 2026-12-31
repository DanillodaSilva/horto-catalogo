import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { ComponentType } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LojaPublica, PedidoConflito } from '../api/tipos'
import { CLUBE, lojaDeTeste, PEONIAS, VASO } from './dadosDeTeste'
import { listaVazia } from './lista'

// Cada teste importa a loja inteira de novo, o que demora com a máquina ocupada.
vi.setConfig({ testTimeout: 30_000 })

type Resposta = { status: number; corpo: unknown } | 'sem rede'
let loja: Resposta
let pedidos: Record<string, unknown>[]
let respostas: Resposta[]

function responder(resposta: Resposta | undefined) {
  if (!resposta || resposta === 'sem rede') return Promise.reject(new TypeError('sem rede'))
  return Promise.resolve(new Response(JSON.stringify(resposta.corpo), { status: resposta.status }))
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  // A abertura tem os próprios testes.
  sessionStorage.setItem('abertura:v1', '1')
  loja = { status: 200, corpo: lojaDeTeste() }
  pedidos = []
  respostas = []
  window.scrollTo = vi.fn() as typeof window.scrollTo
  vi.stubGlobal(
    'fetch',
    vi.fn((caminho: string, opcoes: RequestInit) => {
      if (caminho === '/api/publico/loja') return responder(loja)
      pedidos.push(JSON.parse(String(opcoes.body)) as Record<string, unknown>)
      return responder(respostas.shift())
    }),
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  document.cookie = 'dev_host=; path=/; max-age=0'
})

/** Módulos novos a cada vez: é o mesmo que recarregar a página. */
async function abrir(caminho: string) {
  history.replaceState(null, '', caminho)
  vi.resetModules()
  const { default: Loja } = (await import('./index')) as { default: ComponentType }
  const tela = render(<Loja />)
  return tela
}

function guardar(quantidade = 2) {
  const { id, nome, precoCentavos, fotoId } = PEONIAS
  const lista = listaVazia()
  lista.itens = [
    { produtoId: id, nome, precoVistoCentavos: precoCentavos, fotoId, quantidade },
    { produtoId: VASO.id, nome: VASO.nome, precoVistoCentavos: 3990, fotoId: null, quantidade: 1 },
  ]
  localStorage.setItem('lista:v1', JSON.stringify(lista))
  return lista
}

const criado = {
  status: 201,
  corpo: {
    numero: 12,
    itens: [
      { nome: PEONIAS.nome, precoCentavos: 21900, quantidade: 2, subtotalCentavos: 43800 },
      { nome: VASO.nome, precoCentavos: 3990, quantidade: 1, subtotalCentavos: 3990 },
    ],
    totalCentavos: 47790,
    dataDesejada: '2027-01-12',
    periodo: 'MANHA',
    modalidade: 'ENTREGA',
    clube: null,
  },
}

function conflito(codigo: string, mudancas: Partial<PedidoConflito>, base = lojaDeTeste()) {
  const dados: PedidoConflito = {
    itens: [
      { produtoId: 12, situacao: 'OK', precoCentavos: 21900 },
      { produtoId: 31, situacao: 'OK', precoCentavos: 3990 },
    ],
    totalCentavos: 47790,
    fazRetirada: base.fazRetirada,
    fazEntrega: base.fazEntrega,
    datas: base.datas,
    clube: base.clube,
    clubeEscolhido: null,
    ...mudancas,
  }
  return { status: 409, corpo: { codigo, mensagem: 'x', campos: {}, dados } }
}

const botao = (nome: string | RegExp) => screen.findByRole('button', { name: nome })
const DADOS = {
  'Seu nome': 'Ana Segredo',
  'Seu WhatsApp': '00900000002',
  Rua: 'Rua Secreta',
  Número: '10',
  Bairro: 'Bairro Oculto',
  Cidade: 'Cidade Oculta',
  'Mensagem (opcional)': 'Segredo & cia',
}

/** Do passo 1 até "Seu pedido", com entrega de manhã. */
async function preencher(pessoa: UserEvent) {
  await pessoa.click(await botao('Preencher entrega'))
  for (const [campo, valor] of Object.entries(DADOS)) {
    await pessoa.type(screen.getByLabelText(campo), valor)
  }
  await pessoa.click(screen.getByRole('radio', { name: 'Manhã' }))
  await pessoa.click(await botao('Conferir pedido'))
}

const enviar = async (pessoa: UserEvent) =>
  pessoa.click(await botao(/^(Enviar no WhatsApp|Tentar de novo)$/))

describe('compra', () => {
  it('vai da sacola ao WhatsApp, e os dados de quem compra só existem na mensagem', async () => {
    const pessoa = userEvent.setup()
    const registros = [vi.spyOn(console, 'log'), vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
    const gravado = vi.spyOn(Storage.prototype, 'setItem')
    guardar()
    sessionStorage.setItem('pedido:v1', 'Olá! Cartão: antigo')
    respostas = [criado]
    await abrir('/lista')
    expect(sessionStorage.getItem('pedido:v1')).toBeNull()
    await preencher(pessoa)
    expect(await screen.findByText(/^Pedido - Flor de Exemplo Olá!/)).toHaveTextContent('Ana Segredo')
    await enviar(pessoa)

    const link = await screen.findByRole('link', { name: 'Abrir o WhatsApp' })
    expect(pedidos).toHaveLength(1)
    const { chave, ...resto } = pedidos[0] ?? {}
    expect(chave).toMatch(/^[0-9a-f-]{36}$/)
    expect(resto).toEqual({
      itens: [
        { produtoId: 12, quantidade: 2 },
        { produtoId: 31, quantidade: 1 },
      ],
      dataDesejada: '2027-01-12',
      periodo: 'MANHA',
      modalidade: 'ENTREGA',
      clube: null,
      totalVistoCentavos: 47790,
    })

    const endereco = link.getAttribute('href') ?? ''
    expect(endereco).toMatch(/^https:\/\/wa\.me\/5500900000001\?text=/)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveFocus()
    const mensagem = decodeURIComponent(endereco)
    expect(mensagem).toContain('Pedido 12 - Flor de Exemplo')
    expect(mensagem).toContain('Comprador: Ana Segredo, (00) 90000-0002')
    expect(mensagem).toContain('Cartão: "Segredo & cia"')

    const fora = JSON.stringify([
      gravado.mock.calls,
      { ...localStorage },
      { ...sessionStorage },
      location.href,
      history.state,
      vi.mocked(fetch).mock.calls,
      registros.map((registro) => registro.mock.calls),
    ])
    for (const dado of ['Segredo', '00900000002', '90000-0002', 'Secreta', 'Oculto', 'Oculta']) {
      expect(fora).not.toContain(dado)
    }
    expect(location.pathname + location.search + location.hash).toBe('/pronto')
    expect(localStorage.getItem('lista:v1')).toBeNull()
  })

  it('cada campo que falta diz o que é, e o foco vai para o primeiro', async () => {
    const pessoa = userEvent.setup()
    guardar()
    await abrir('/lista')
    await pessoa.click(await botao('Preencher entrega'))
    expect(screen.getByRole('heading', { name: 'Entrega', level: 2 })).toHaveFocus()
    await pessoa.click(await botao('Conferir pedido'))
    const nome = screen.getByLabelText('Seu nome')
    expect(nome).toHaveFocus()
    expect(nome).toHaveAccessibleDescription('Escreva seu nome.')
    expect(screen.getByText('Escolha manhã ou tarde.')).toBeInTheDocument()
    await pessoa.type(nome, 'Ana')
    expect(screen.queryByText('Escreva seu nome.')).not.toBeInTheDocument()

    await pessoa.click(screen.getByRole('radio', { name: 'Retirar na loja' }))
    expect(screen.queryByLabelText('Rua')).not.toBeInTheDocument()
    const dia = screen.getByLabelText('Dia')
    await pessoa.clear(dia)
    await pessoa.type(dia, '2027-01-17')
    await pessoa.type(screen.getByLabelText('Seu WhatsApp'), '00900000002')
    await pessoa.click(screen.getByRole('radio', { name: 'Tarde' }))
    await pessoa.click(await botao('Conferir pedido'))
    expect(screen.getByText('A loja não atende nesse dia. Escolha outro.')).toBeInTheDocument()
    expect(dia).toHaveFocus()
    expect(pedidos).toHaveLength(0)
  })

  it('sem rede, mantém tudo e repete com a mesma chave', async () => {
    const pessoa = userEvent.setup()
    guardar()
    respostas = ['sem rede', criado]
    await abrir('/lista')
    await preencher(pessoa)
    await enviar(pessoa)
    expect(
      await screen.findByText('Sem internet. Seus dados continuam aqui.'),
    ).toBeInTheDocument()
    await enviar(pessoa)
    await screen.findByRole('link', { name: 'Abrir o WhatsApp' })
    expect(pedidos[1]).toEqual(pedidos[0])
  })

  it('fechar e abrir a sacola não perde o que foi escrito; recarregar perde', async () => {
    const pessoa = userEvent.setup()
    guardar()
    const { unmount } = await abrir('/lista')
    await preencher(pessoa)
    await pessoa.click(await botao('Fechar'))
    await pessoa.click(await botao('Abrir sacola, 3 itens'))
    await pessoa.click(await botao('Preencher entrega'))
    expect(screen.getByLabelText('Seu nome')).toHaveValue('Ana Segredo')
    unmount()

    await abrir('/lista')
    await pessoa.click(await botao('Preencher entrega'))
    expect(screen.getByLabelText('Seu nome')).toHaveValue('')
    // O dia e o período não são de ninguém: ficam com a sacola.
    expect(screen.getByRole('radio', { name: 'Manhã' })).toBeChecked()
  })

  it('outro conteúdo é outra chave', async () => {
    const pessoa = userEvent.setup()
    guardar()
    respostas = ['sem rede', 'sem rede']
    await abrir('/lista')
    await preencher(pessoa)
    await enviar(pessoa)
    await pessoa.click(await botao('Corrigir dados'))
    await pessoa.click(screen.getByRole('radio', { name: 'Tarde' }))
    await pessoa.click(await botao('Conferir pedido'))
    await enviar(pessoa)
    await waitFor(() => expect(pedidos).toHaveLength(2))
    expect(pedidos[1]).toMatchObject({ periodo: 'TARDE' })
    expect(pedidos[1]?.chave).not.toBe(pedidos[0]?.chave)
  })

  it('429 pede para esperar', async () => {
    const pessoa = userEvent.setup()
    guardar()
    respostas = [
      { status: 429, corpo: { codigo: 'LIMITE_PEDIDOS', mensagem: 'x', campos: {} } },
    ]
    await abrir('/lista')
    await preencher(pessoa)
    await enviar(pessoa)
    expect(
      await screen.findByText(
        'Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo.',
      ),
    ).toBeInTheDocument()
  })
})

describe('409', () => {
  async function ate(resposta: Resposta) {
    const pessoa = userEvent.setup()
    guardar()
    respostas = [resposta, criado]
    await abrir('/lista')
    await preencher(pessoa)
    await enviar(pessoa)
    return pessoa
  }

  it('preço mudou: mostra os dois valores, foca o total e só sai com novo toque', async () => {
    const pessoa = await ate(
      conflito('PRECO_MUDOU', {
        itens: [
          { produtoId: 12, situacao: 'OK', precoCentavos: 25000 },
          { produtoId: 31, situacao: 'OK', precoCentavos: 3990 },
        ],
        totalCentavos: 53990,
      }),
    )
    const aviso = await screen.findByText(/^O total agora é R\$\s539,90\. Confira e envie de novo/)
    await waitFor(() => expect(aviso).toHaveFocus())
    expect(screen.getByText(/^O preço mudou de R\$\s219,00 para R\$\s250,00\.$/)).toBeInTheDocument()
    expect(pedidos).toHaveLength(1)

    await pessoa.click(await botao('Preencher entrega'))
    expect(screen.getByLabelText('Rua')).toHaveValue('Rua Secreta')
    await pessoa.click(await botao('Conferir pedido'))
    await enviar(pessoa)
    await screen.findByRole('link', { name: 'Abrir o WhatsApp' })
    expect(pedidos[1]?.totalVistoCentavos).toBe(53990)
    expect(pedidos[1]?.chave).not.toBe(pedidos[0]?.chave)
  })

  it('item em falta sai com aviso', async () => {
    await ate(
      conflito('ITEM_EM_FALTA', {
        itens: [
          { produtoId: 12, situacao: 'EM_FALTA', precoCentavos: null },
          { produtoId: 31, situacao: 'OK', precoCentavos: 3990 },
        ],
        totalCentavos: 3990,
      }),
    )
    expect(
      await screen.findByText('Peônias com eucalipto está em falta e saiu da sua sacola.'),
    ).toBeInTheDocument()
    const sacola = screen.getByRole('dialog', { name: 'Sacola' })
    expect(within(sacola).getAllByRole('listitem')).toHaveLength(1)
    expect(localStorage.getItem('lista:v1')).not.toContain('Peônias')
  })

  it('data que deixou de valer: avisa no campo e pede outra', async () => {
    const { datas } = lojaDeTeste()
    await ate(conflito('DATA_INVALIDA', { datas: { ...datas, primeira: '2027-01-13' } }))
    const dia = await screen.findByLabelText('Dia')
    expect(dia).toHaveAccessibleDescription('O dia 12/01 não está mais disponível. Escolha outro.')
    expect(dia).toHaveValue('')
    expect(pedidos).toHaveLength(1)
  })

  it('modalidade que saiu: fica com a que existe e avisa', async () => {
    await ate(conflito('MODALIDADE_INDISPONIVEL', { fazEntrega: false }))
    expect(
      await screen.findByText('A loja mudou as opções de entrega. Confira a sua escolha.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Retirada na loja' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Rua')).not.toBeInTheDocument()
  })
})

describe('sacola', () => {
  it('ao abrir, compara com o catálogo e avisa cada mudança', async () => {
    guardar()
    const corpo: LojaPublica = lojaDeTeste({ produtos: [{ ...PEONIAS, precoCentavos: 20000 }] })
    loja = { status: 200, corpo }
    await abrir('/lista')
    expect(
      await screen.findByText('Vaso de barro não está mais no catálogo e saiu da sua sacola.'),
    ).toBeInTheDocument()
    expect(screen.getByText(/^O preço mudou de R\$\s219,00 para R\$\s200,00\.$/)).toBeInTheDocument()
  })

  it('ao tirar um item, o foco vai para o próximo e depois para o título', async () => {
    const pessoa = userEvent.setup()
    guardar(1)
    await abrir('/lista')
    await pessoa.click(await botao('Tirar: Peônias com eucalipto'))
    expect(screen.getByRole('button', { name: 'Tirar: Vaso de barro' })).toHaveFocus()
    await pessoa.click(screen.getByRole('button', { name: 'Tirar: Vaso de barro' }))
    expect(screen.getByText(/^Sua sacola está vazia/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sacola' })).toHaveFocus()
  })

  it('a assinatura soma, troca e sai', async () => {
    const pessoa = userEvent.setup()
    loja = { status: 200, corpo: lojaDeTeste({ clube: CLUBE }) }
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = vi.fn()
        unobserve = vi.fn()
        disconnect = vi.fn()
      },
    )
    await abrir('/')
    await pessoa.click(await botao('Assinar'))
    expect(await screen.findByText('Assinatura Média na sacola')).toBeInTheDocument()
    await pessoa.click(screen.getByRole('radio', { name: 'Todo mês' }))
    await pessoa.click(await botao('Assinar'))
    await pessoa.click(await botao('Abrir sacola, 1 item'))
    const sacola = await screen.findByRole('dialog', { name: 'Sacola' })
    expect(within(sacola).getByText('Assinatura Média, todo mês (1 entrega por mês)')).toBeInTheDocument()
    expect(within(sacola).getAllByText(/^R\$\s119,00$/)).toHaveLength(2)
    await pessoa.click(within(sacola).getByRole('button', { name: 'Tirar: Assinatura Média' }))
    expect(within(sacola).getByText(/^Sua sacola está vazia/)).toBeInTheDocument()
  })

  it('sacola vencida é apagada do aparelho ao abrir', async () => {
    const lista = guardar()
    lista.salvaEm = Date.now() - 8 * 24 * 60 * 60 * 1000
    localStorage.setItem('lista:v1', JSON.stringify(lista))
    await abrir('/')
    expect(localStorage.getItem('lista:v1')).toBeNull()
  })

  it('assinatura que a loja deixou de oferecer sai com aviso', async () => {
    const lista = guardar()
    lista.clube = { tamanho: 'M', ritmo: 'SEMANAL', vistoCentavos: 42840 }
    localStorage.setItem('lista:v1', JSON.stringify(lista))
    await abrir('/lista')
    expect(
      await screen.findByText('A loja não oferece mais esta assinatura. Ela saiu da sua sacola.'),
    ).toBeInTheDocument()
  })
})

describe('janelas e endereços', () => {
  it('abre o produto, põe na sacola na hora e volta para onde estava', async () => {
    const pessoa = userEvent.setup()
    await abrir('/')
    await screen.findByRole('heading', { level: 1 })
    // A primeira tela pode destacar o mesmo produto: aqui vale o da grade.
    const grade = within(document.getElementById('flores') as HTMLElement)
    const nome = grade.getByRole('button', { name: 'Peônias com eucalipto' })
    await pessoa.click(nome)
    expect(location.pathname).toBe('/p/12')
    const janela = await screen.findByRole('dialog', { name: 'Peônias com eucalipto' })
    await pessoa.click(within(janela).getByRole('button', { name: 'Mais um' }))
    expect(within(janela).getByText(/^R\$\s438,00$/)).toBeInTheDocument()
    await pessoa.click(within(janela).getByRole('button', { name: 'Colocar na sacola' }))
    // Sem esperar animação nenhuma.
    expect(
      screen.getByRole('button', { name: 'Abrir sacola, 2 itens', hidden: true }),
    ).toBeInTheDocument()
    expect(screen.getByText('Peônias com eucalipto na sacola')).toBeInTheDocument()
    await waitFor(() => expect(location.pathname).toBe('/'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(nome).toHaveFocus()
  })

  it('endereço antigo leva ao novo; aberto direto, fechar vai para a casa', async () => {
    const pessoa = userEvent.setup()
    await abrir('/produto/12')
    await screen.findByRole('dialog', { name: 'Peônias com eucalipto' })
    expect(location.pathname).toBe('/p/12')
    await pessoa.click(screen.getByRole('button', { name: 'Fechar' }))
    await waitFor(() => expect(location.pathname).toBe('/'))
  })

  it('o botão voltar fecha a janela', async () => {
    const pessoa = userEvent.setup()
    await abrir('/')
    await pessoa.click(await botao('Abrir sacola, 0 itens'))
    await screen.findByRole('dialog', { name: 'Sacola' })
    act(() => history.back())
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('produto que não existe: casa, com aviso', async () => {
    await abrir('/p/999')
    expect(await screen.findByText('Este produto não está mais no catálogo.')).toBeInTheDocument()
    expect(location.pathname).toBe('/')
  })

  it('em falta: sem quantidade, botão desligado, e o coração continua', async () => {
    loja = { status: 200, corpo: lojaDeTeste({ produtos: [{ ...PEONIAS, emFalta: true }] }) }
    await abrir('/p/12')
    const janela = await screen.findByRole('dialog')
    expect(within(janela).getByRole('button', { name: 'Em falta no momento' })).toBeDisabled()
    expect(within(janela).queryByRole('button', { name: 'Mais um' })).not.toBeInTheDocument()
    expect(within(janela).getByRole('button', { name: /^Favoritar/ })).toBeInTheDocument()
  })

  it('/pronto sem pedido na memória vai para a casa', async () => {
    await abrir('/pronto')
    await screen.findByRole('heading', { level: 1, name: 'Flores para alegrar o dia' })
    expect(location.pathname).toBe('/')
  })

  it.each([
    ['/nada', 'Página não encontrada'],
    ['/privacidade', 'Privacidade'],
  ])('%s mostra "%s"', async (caminho, titulo) => {
    await abrir(caminho)
    expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeInTheDocument()
    // O título é escrito logo depois de a tela aparecer.
    await waitFor(() => expect(document.title).toBe(`${titulo} | Flor de Exemplo`))
  })

  it('loja pausada não mostra nada da loja', async () => {
    loja = { status: 503, corpo: { codigo: 'LOJA_INDISPONIVEL', mensagem: 'x', campos: {} } }
    await abrir('/lista')
    await screen.findByRole('heading', {
      name: 'Loja temporariamente indisponível por questões internas',
    })
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
  })

  it('sem conseguir abrir, tenta de novo', async () => {
    const pessoa = userEvent.setup()
    loja = { status: 400, corpo: { codigo: 'REQUISICAO_INVALIDA', mensagem: 'x', campos: {} } }
    await abrir('/')
    const tentar = await botao('Tentar de novo')
    loja = { status: 200, corpo: lojaDeTeste() }
    await pessoa.click(tentar)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Flores para alegrar o dia' }),
    ).toBeInTheDocument()
  })

  it('estilo que não carrega: a loja abre com o neutro', async () => {
    vi.doMock('./estilos/petala/index', () => {
      throw new Error('arquivo não existe mais')
    })
    await abrir('/')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Flores para alegrar o dia' }),
    ).toBeInTheDocument()
    vi.doUnmock('./estilos/petala/index')
  })
})

describe('favoritas', () => {
  it('marca, guarda no aparelho e tira pela janela', async () => {
    const pessoa = userEvent.setup()
    const { unmount } = await abrir('/')
    await pessoa.click(await botao('Favoritar Peônias com eucalipto'))
    expect(localStorage.getItem('favoritas:v1')).toBe('[12]')
    unmount()

    await abrir('/')
    await pessoa.click(await botao('Favoritas, 1'))
    const janela = await screen.findByRole('dialog', { name: 'Suas favoritas' })
    await pessoa.click(within(janela).getByRole('button', { name: /^Favoritar Peônias/ }))
    expect(within(janela).getByText('Toque no coração de uma flor para guardar aqui.')).toBeInTheDocument()
    expect(localStorage.getItem('favoritas:v1')).toBe('[]')
  })

  it('com o armazenamento bloqueado, vale enquanto a página está aberta', async () => {
    const pessoa = userEvent.setup()
    const bloqueado = () => {
      throw new DOMException('bloqueado', 'SecurityError')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(bloqueado)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(bloqueado)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(bloqueado)
    await abrir('/')
    await pessoa.click(await botao('Favoritar Peônias com eucalipto'))
    expect(await botao('Favoritas, 1')).toBeInTheDocument()
    await pessoa.click(await botao('Colocar Vaso de barro na sacola'))
    expect(await botao('Abrir sacola, 1 item')).toBeInTheDocument()
  })

  it('duas lojas no mesmo endereço de desenvolvimento não se misturam', async () => {
    const pessoa = userEvent.setup()
    document.cookie = 'dev_host=umaloja; path=/'
    const { unmount } = await abrir('/')
    await pessoa.click(await botao('Favoritar Peônias com eucalipto'))
    await pessoa.click(await botao('Colocar Vaso de barro na sacola'))
    unmount()

    document.cookie = 'dev_host=outraloja; path=/'
    await abrir('/')
    expect(await botao('Favoritas, 0')).toBeInTheDocument()
    expect(await botao('Abrir sacola, 0 itens')).toBeInTheDocument()
    expect(localStorage.getItem('favoritas:v1:umaloja')).toBe('[12]')
  })
})
