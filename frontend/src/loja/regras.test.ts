import { describe, expect, it } from 'vitest'
import type { PedidoCriado } from '../api/tipos'
import { linkDoWhatsapp } from '../util/whatsapp'
import { lojaDeTeste, PEONIAS, produtoDeTeste, VASO } from './dadosDeTeste'
import { filtrar } from './filtro'
import { comRegrasNovas, formularioInicial } from './formulario'
import { colocar, conferir, type ItemDaLista, lerLista, listaCom } from './lista'
import { aplicarConflito, erroDaData, montarMensagem } from './pedido'

const DIA = 24 * 60 * 60_000
const PEDIDO: PedidoCriado = {
  numero: 12,
  itens: [
    { nome: PEONIAS.nome, precoCentavos: 21900, quantidade: 2, subtotalCentavos: 43800 },
    { nome: VASO.nome, precoCentavos: 3990, quantidade: 1, subtotalCentavos: 3990 },
  ],
  totalCentavos: 47790,
  dataDesejada: '2027-01-12',
  modalidade: 'ENTREGA',
}

function item(produtoId: number, mudancas: Partial<ItemDaLista> = {}): ItemDaLista {
  const nome = `Produto ${produtoId}`
  return { produtoId, nome, precoVistoCentavos: 1000, fotoId: null, quantidade: 1, ...mudancas }
}

describe('mensagem do WhatsApp', () => {
  it('é exatamente a do exemplo', () => {
    expect(montarMensagem('Flor de Exemplo', PEDIDO, 'Feliz aniversário!')).toBe(
      `Olá! Quero fazer este pedido na Flor de Exemplo:

Pedido 12
2x Peônias com eucalipto - R$ 438,00
1x Vaso de barro - R$ 39,90

Total: R$ 477,90 (entrega a combinar)
Data: 12/01/2027
Entrega: vou mandar o endereço
Cartão: "Feliz aniversário!"`,
    )
  })

  it('na retirada e sem cartão, termina em "Retirada na loja"', () => {
    const texto = montarMensagem('Loja', { ...PEDIDO, modalidade: 'RETIRADA' }, '  \n ')
    expect(texto).toMatch(/Total: R\$ 477,90\nData: 12\/01\/2027\nRetirada na loja$/)
  })

  it('chega inteira com acento, aspas, quebra de linha, & e #', () => {
    const cartao = 'Mãe & "Vó"\r\n#1 100% + amor? 🌷'
    const texto = montarMensagem('Flor & Cia #1', PEDIDO, cartao)
    const endereco = new URL(linkDoWhatsapp('5500900000001', texto))
    expect(endereco.origin + endereco.pathname).toBe('https://wa.me/5500900000001')
    expect(endereco.hash).toBe('')
    expect([...endereco.searchParams.keys()]).toEqual(['text'])
    expect(endereco.searchParams.get('text')).toBe(texto)
    expect(texto).toContain('Cartão: "Mãe & "Vó"\n#1 100% + amor? 🌷"')
    expect(texto).not.toContain('\u00a0')
  })

  it('não quebra com um emoji cortado ao meio', () => {
    const texto = montarMensagem('Loja', PEDIDO, `Oi ${'🌷'.slice(0, 1)}`)
    expect(() => linkDoWhatsapp('5500900000001', texto)).not.toThrow()
  })
})

describe('lista guardada', () => {
  const agora = Date.UTC(2027, 0, 10)

  it('vale por 7 dias', () => {
    const texto = JSON.stringify(listaCom([item(1)], agora))
    expect(lerLista(texto, agora + 7 * DIA).itens).toHaveLength(1)
    expect(lerLista(texto, agora + 7 * DIA + 1).itens).toEqual([])
  })

  it('mantém a chave ao ser lida de novo', () => {
    const lista = listaCom([item(1)], agora)
    expect(lerLista(JSON.stringify(lista), agora).chave).toBe(lista.chave)
  })

  it.each([null, '', '{', '[]', '{"itens":1}', '{"salvaEm":"x","chave":"a","itens":[]}'])(
    'estragada (%s) vira vazia',
    (texto) => {
      expect(lerLista(texto, agora).itens).toEqual([])
    },
  )

  it('descarta item inválido e fica com os outros', () => {
    const itens = [item(1), item(2, { quantidade: 21 }), item(3, { quantidade: 0 })]
    const texto = JSON.stringify(listaCom(itens, agora))
    expect(lerLista(texto, agora).itens).toEqual([item(1)])
  })

  it('soma até 20 unidades e avisa', () => {
    const { itens } = colocar([], PEONIAS, 15)
    expect(colocar(itens, PEONIAS, 5)).toMatchObject({ resultado: 'colocado' })
    const passou = colocar(itens, PEONIAS, 6)
    expect(passou.resultado).toBe('maximo')
    expect(passou.itens[0]?.quantidade).toBe(20)
  })

  it('aceita até 20 produtos diferentes', () => {
    const itens = Array.from({ length: 20 }, (_, indice) => item(indice + 1))
    expect(colocar(itens, produtoDeTeste(21), 1)).toEqual({ itens, resultado: 'cheia' })
    expect(colocar(itens, produtoDeTeste(20), 1).resultado).toBe('colocado')
  })

  it('confere com o catálogo: preço de agora, em falta e excluído fora', () => {
    const catalogo = [
      produtoDeTeste(1, { precoCentavos: 1500 }),
      produtoDeTeste(2, { emFalta: true }),
    ]
    const conferida = conferir([item(1, { quantidade: 2 }), item(2), item(3)], catalogo)
    expect(conferida).toMatchObject({ unidades: 2, totalCentavos: 3000 })
    expect(conferida.vivos[0]?.item.precoVistoCentavos).toBe(1000)
    expect(conferida.sairam.map(({ motivo }) => motivo)).toEqual(['EM_FALTA', 'EXCLUIDO'])
  })
})

describe('datas', () => {
  const { datas } = lojaDeTeste()

  it.each([
    ['', 'Escolha uma data.'],
    ['2027-01-11', 'Escolha uma data entre 12/01/2027 e 12/03/2027.'],
    ['2027-03-13', 'Escolha uma data entre 12/01/2027 e 12/03/2027.'],
    ['2027-01-17', 'A loja não atende nesse dia. Escolha outra data.'],
    ['2027-01-12', null],
    ['2027-03-12', null],
  ])('%s: %s', (data, erro) => {
    expect(erroDaData(data, datas)).toBe(erro)
  })

  it('a que deixou de valer sai com aviso', () => {
    const antes = formularioInicial(lojaDeTeste())
    const depois = comRegrasNovas(
      antes,
      lojaDeTeste({ datas: { ...datas, primeiras: ['2027-01-13'], primeira: '2027-01-13' } }),
    )
    expect(antes.data).toBe('2027-01-12')
    expect(depois).toMatchObject({ data: '', dataPerdida: '2027-01-12' })
  })

  it('a digitada que nunca valeu continua no campo', () => {
    const domingo = { ...formularioInicial(lojaDeTeste()), data: '2027-01-17', outraData: true }
    const depois = comRegrasNovas(domingo, lojaDeTeste({ datas: { ...datas } }))
    expect(depois).toMatchObject({ data: '2027-01-17', outraData: true, dataPerdida: null })
  })

  it('a modalidade que sumiu troca pela outra, com aviso', () => {
    const depois = comRegrasNovas(
      formularioInicial(lojaDeTeste()),
      lojaDeTeste({ fazRetirada: false }),
    )
    expect(depois).toMatchObject({ modalidade: 'ENTREGA', modalidadeMudou: true })
  })
})

it('um 409 atualiza preço, falta, exclusão, datas e modalidades de uma vez', () => {
  const loja = lojaDeTeste({ produtos: [PEONIAS, VASO, produtoDeTeste(1)] })
  const nova = aplicarConflito(loja, {
    itens: [
      { produtoId: 12, situacao: 'OK', precoCentavos: 9500 },
      { produtoId: 31, situacao: 'EM_FALTA', precoCentavos: null },
      { produtoId: 1, situacao: 'INDISPONIVEL', precoCentavos: null },
    ],
    totalCentavos: 9500,
    fazRetirada: false,
    fazEntrega: true,
    datas: { ...loja.datas, primeira: '2027-01-13' },
  })
  expect(nova.produtos).toEqual([
    { ...PEONIAS, precoCentavos: 9500 },
    { ...VASO, emFalta: true },
  ])
  expect(nova).toMatchObject({ fazRetirada: false, datas: { primeira: '2027-01-13' } })
})

it('a busca ignora acento e maiúscula e soma com a categoria', () => {
  const produtos = [PEONIAS, VASO]
  expect(filtrar(produtos, { busca: ' PEONIAS ', categoria: 'TUDO' })).toEqual([PEONIAS])
  expect(filtrar(produtos, { busca: 'peonias', categoria: 'VASOS' })).toEqual([])
  expect(filtrar(produtos, { busca: '', categoria: 'PLANTAS' })).toEqual(produtos)
})
