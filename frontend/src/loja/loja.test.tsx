import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentType } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { LojaPublica, PedidoConflito, PedidoEntrada } from '../api/tipos'
import { lojaDeTeste, PEONIAS, VASO } from './dadosDeTeste'
import { listaCom } from './lista'
import { PaginaInicial } from './PaginaInicial'
import { paraPagina } from './filtro'

// Cada teste importa a loja inteira de novo, o que demora com a máquina ocupada.
vi.setConfig({ testTimeout: 20_000 })

const irPara = vi.hoisted(() => vi.fn())
vi.mock('./irPara', () => ({ irPara }))

type Resposta = { status: number; corpo: unknown } | 'sem rede'
let loja: Resposta
let pedidos: PedidoEntrada[]
let respostas: Resposta[]

function responder(resposta: Resposta | undefined) {
  if (!resposta || resposta === 'sem rede') return Promise.reject(new TypeError('sem rede'))
  return Promise.resolve(new Response(JSON.stringify(resposta.corpo), { status: resposta.status }))
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  irPara.mockClear()
  loja = { status: 200, corpo: lojaDeTeste() }
  pedidos = []
  respostas = []
  window.scrollTo = vi.fn()
  vi.stubGlobal(
    'fetch',
    vi.fn((caminho: string, opcoes: RequestInit) => {
      if (caminho === '/api/publico/loja') return responder(loja)
      pedidos.push(JSON.parse(String(opcoes.body)) as PedidoEntrada)
      return responder(respostas.shift())
    }),
  )
})

/** Módulos novos a cada vez: é o mesmo que recarregar a página. */
async function abrir(caminho: string) {
  history.replaceState(null, '', caminho)
  vi.resetModules()
  const { default: Loja } = (await import('./index')) as { default: ComponentType }
  return render(<Loja />)
}

function guardar(quantidade = 2) {
  const { id, nome, precoCentavos, fotoId } = PEONIAS
  const item = { produtoId: id, nome, precoVistoCentavos: precoCentavos, fotoId, quantidade }
  const vaso = {
    produtoId: VASO.id,
    nome: VASO.nome,
    precoVistoCentavos: 3990,
    fotoId: null,
    quantidade: 1,
  }
  const lista = listaCom([item, vaso])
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
    modalidade: 'RETIRADA',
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
    ...mudancas,
  }
  return { status: 409, corpo: { codigo, mensagem: 'x', campos: {}, dados } }
}

const pedir = () => screen.findByRole('button', { name: 'Pedir pelo WhatsApp' })

it('vai do produto ao WhatsApp, e o cartão só aparece na mensagem', async () => {
  const pessoa = userEvent.setup()
  const lista = guardar()
  respostas = [criado]
  await abrir('/lista')
  await pessoa.type(await screen.findByLabelText('Mensagem do cartão (opcional)'), 'Segredo & cia')
  await pessoa.click(await pedir())

  await screen.findByRole('heading', { name: 'Pedido pronto' })
  expect(pedidos).toEqual([
    {
      chave: lista.chave,
      itens: [
        { produtoId: 12, quantidade: 2 },
        { produtoId: 31, quantidade: 1 },
      ],
      dataDesejada: '2027-01-12',
      modalidade: 'RETIRADA',
      totalVistoCentavos: 47790,
    },
  ])
  expect(irPara).toHaveBeenCalledOnce()
  const endereco = String(irPara.mock.calls[0]?.[0])
  expect(endereco).toMatch(/^https:\/\/wa\.me\/5500900000001\?text=/)
  expect(decodeURIComponent(endereco)).toContain('Cartão: "Segredo & cia"')
  expect(location.pathname + location.search + location.hash).toBe('/pronto')
  expect(localStorage.getItem('lista:v1')).toBeNull()
  expect(JSON.stringify({ ...localStorage })).not.toContain('Segredo')
  expect(screen.getByRole('link', { name: 'Minha lista, 0 itens' })).toBeInTheDocument()
})

it('sem rede, mantém tudo e repete com a mesma chave', async () => {
  const pessoa = userEvent.setup()
  guardar()
  respostas = ['sem rede', criado]
  await abrir('/lista')
  await pessoa.type(await screen.findByLabelText('Mensagem do cartão (opcional)'), 'Oi')
  await pessoa.click(screen.getByRole('radio', { name: 'quarta, 13/01/2027' }))
  await pessoa.click(await pedir())
  expect(await screen.findByText('Sem internet. Sua lista está guardada.')).toBeInTheDocument()
  expect(screen.getByLabelText('Mensagem do cartão (opcional)')).toHaveValue('Oi')
  await pessoa.click(await pedir())
  await screen.findByRole('heading', { name: 'Pedido pronto' })
  expect(pedidos[1]).toEqual(pedidos[0])
})

it('sem rede e depois recarregada, volta com a mesma data; outra data é outra chave', async () => {
  const pessoa = userEvent.setup()
  guardar()
  respostas = ['sem rede', 'sem rede']
  const { unmount } = await abrir('/lista')
  await pessoa.click(await screen.findByRole('radio', { name: 'quarta, 13/01/2027' }))
  await pessoa.click(await pedir())
  await screen.findByText('Sem internet. Sua lista está guardada.')
  unmount()
  await abrir('/lista')
  expect(await screen.findByRole('radio', { name: 'quarta, 13/01/2027' })).toBeChecked()
  await pessoa.click(screen.getByRole('radio', { name: 'quinta, 14/01/2027' }))
  await pessoa.click(await pedir())
  await waitFor(() => expect(pedidos).toHaveLength(2))
  expect(pedidos[1]?.chave).not.toBe(pedidos[0]?.chave)
})

it('PRECO_MUDOU: mostra os dois valores, foca o total e só sai com novo toque', async () => {
  const pessoa = userEvent.setup()
  guardar()
  respostas = [
    conflito('PRECO_MUDOU', {
      itens: [
        { produtoId: 12, situacao: 'OK', precoCentavos: 25000 },
        { produtoId: 31, situacao: 'OK', precoCentavos: 3990 },
      ],
      totalCentavos: 53990,
    }),
    criado,
  ]
  await abrir('/lista')
  await pessoa.click(await pedir())
  const aviso = await screen.findByText(/^O total agora é R\$\s539,90\. Confira e toque de novo/)
  expect(screen.getByText(/^O preço mudou de R\$\s219,00 para R\$\s250,00\.$/)).toBeInTheDocument()
  expect(aviso.closest('[data-aviso]')).toHaveFocus()
  expect(pedidos).toHaveLength(1)
  expect(irPara).not.toHaveBeenCalled()

  await pessoa.click(await pedir())
  await waitFor(() => expect(irPara).toHaveBeenCalledOnce())
  expect(pedidos[1]?.totalVistoCentavos).toBe(53990)
  expect(pedidos[1]?.chave).not.toBe(pedidos[0]?.chave)
})

it('ITEM_EM_FALTA: tira os itens com aviso', async () => {
  const pessoa = userEvent.setup()
  guardar()
  respostas = [
    conflito('ITEM_EM_FALTA', {
      itens: [
        { produtoId: 12, situacao: 'EM_FALTA', precoCentavos: null },
        { produtoId: 31, situacao: 'OK', precoCentavos: 3990 },
      ],
      totalCentavos: 3990,
    }),
  ]
  await abrir('/lista')
  await pessoa.click(await pedir())
  const aviso = await screen.findByText('Peônias com eucalipto está em falta e saiu da sua lista.')
  await waitFor(() => expect(aviso.closest('[data-aviso]')).toHaveFocus())
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  expect(localStorage.getItem('lista:v1')).not.toContain('Peônias')
})

it('DATA_INVALIDA: desmarca, avisa e pede outra', async () => {
  const pessoa = userEvent.setup()
  guardar()
  const { datas } = lojaDeTeste()
  respostas = [
    conflito('DATA_INVALIDA', {
      datas: { ...datas, primeiras: datas.primeiras.slice(1), primeira: '2027-01-13' },
    }),
  ]
  await abrir('/lista')
  await pessoa.click(await pedir())
  expect(
    await screen.findByText('A data 12/01 não está mais disponível. Escolha outra.'),
  ).toBeInTheDocument()
  const grupo = screen.getByRole('group', { name: 'Para quando?' })
  for (const opcao of within(grupo).getAllByRole('radio')) expect(opcao).not.toBeChecked()
  await pessoa.click(await pedir())
  expect(screen.getByText('Escolha uma data.')).toBeInTheDocument()
  expect(pedidos).toHaveLength(1)
})

it('MODALIDADE_INDISPONIVEL: fica com a que existe e avisa', async () => {
  const pessoa = userEvent.setup()
  guardar()
  respostas = [conflito('MODALIDADE_INDISPONIVEL', { fazRetirada: false })]
  await abrir('/lista')
  await pessoa.click(await pedir())
  expect(
    await screen.findByText('A loja mudou as opções de entrega. Confira a sua escolha.'),
  ).toBeInTheDocument()
  expect(screen.queryByRole('radio', { name: 'Retirar na loja' })).not.toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'Receber em casa' })).toBeChecked()
})

it('ao abrir, compara com o catálogo e avisa cada mudança', async () => {
  guardar()
  const corpo: LojaPublica = lojaDeTeste({ produtos: [{ ...PEONIAS, precoCentavos: 20000 }] })
  loja = { status: 200, corpo }
  await abrir('/lista')
  expect(
    await screen.findByText('Vaso de barro não está mais no catálogo e saiu da sua lista.'),
  ).toBeInTheDocument()
  expect(screen.getByText(/^O preço mudou de R\$\s219,00 para R\$\s200,00\.$/)).toBeInTheDocument()
})

it('"Outra data" confere o dia antes de enviar', async () => {
  const pessoa = userEvent.setup()
  guardar()
  await abrir('/lista')
  await pessoa.click(await screen.findByRole('radio', { name: 'Outra data' }))
  const campo = screen.getByLabelText('Escolha a data')
  await pessoa.type(campo, '2027-01-17')
  await pessoa.click(await pedir())
  expect(screen.getByText('A loja não atende nesse dia. Escolha outra data.')).toBeInTheDocument()
  expect(campo).toHaveFocus()
  expect(pedidos).toHaveLength(0)
})

it('ao tirar um item, o foco vai para o próximo e depois para o título', async () => {
  const pessoa = userEvent.setup()
  guardar(1)
  await abrir('/lista')
  await pessoa.click(await screen.findByRole('button', { name: 'Menos Peônias com eucalipto' }))
  expect(screen.getByRole('link', { name: 'Vaso de barro' })).toHaveFocus()
  await pessoa.click(screen.getByRole('button', { name: 'Tirar Vaso de barro' }))
  expect(screen.getByRole('heading', { name: 'Sua lista está vazia' })).toHaveFocus()
})

it('coloca na lista pela página do produto', async () => {
  const pessoa = userEvent.setup()
  await abrir('/p/12')
  await pessoa.click(await screen.findByRole('button', { name: 'Mais' }))
  await pessoa.click(screen.getByRole('button', { name: 'Colocar na lista' }))
  expect(screen.getByRole('link', { name: 'Minha lista, 2 itens' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /^Ver lista \(2\) R\$\s438,00$/ })).toBeInTheDocument()
  expect(await screen.findByText('Está na sua lista')).toBeInTheDocument()
})

it.each([
  ['/p/999', 'Este produto não está mais no catálogo'],
  ['/nada', 'Página não encontrada'],
  ['/pronto', 'Nenhum pedido aberto'],
  ['/privacidade', 'Privacidade'],
  ['/lista', 'Sua lista está vazia'],
])('%s mostra "%s"', async (caminho, titulo) => {
  await abrir(caminho)
  expect(await screen.findByRole('heading', { level: 1, name: titulo })).toBeInTheDocument()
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
  const tentar = await screen.findByRole('button', { name: 'Tentar de novo' })
  loja = { status: 200, corpo: lojaDeTeste() }
  await pessoa.click(tentar)
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Flores para alegrar o dia' }),
  ).toBeInTheDocument()
})

it('a prévia é a página inteira sem links, títulos nem ids', () => {
  const { container } = render(<PaginaInicial previa loja={paraPagina(lojaDeTeste())} />)
  expect(container.querySelector('a, h1, [id]')).toBeNull()
  expect(container.querySelector('[inert]')).not.toBeNull()
  expect(container).toHaveTextContent('Flores para alegrar o dia')
  expect(container).toHaveTextContent('Atendimento: segunda a sábado')
})
