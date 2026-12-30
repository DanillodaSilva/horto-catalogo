import { describe, expect, it } from 'vitest'
import type { PedidoCriado } from '../api/tipos'
import { mascaraDoTelefone, telefoneCompleto } from '../util/telefone'
import { calcularClube, valorDoClube } from './clube/calculo'
import { maisNovos, opcoesDaSecao, paraMural, paraRoda } from './comum/secoes'
import { CLUBE, lojaDeTeste, PEONIAS, produtoDeTeste, VASO } from './dadosDeTeste'
import { lerFavoritas, semExcluidas } from './favoritas/favoritas'
import { filtrar } from './filtro'
import { colocar, conferir, type ItemDaLista, lerLista, listaVazia } from './lista'
import { aplicarConflito, erroDaData } from './pedido'
import { type DadosDaCompra, type EstadoDaSacola, SEM_DADOS } from './sacola/estado'
import { montarEntrada, passoDoConflito } from './sacola/enviar'
import { linkDoWhatsapp, montar, montarMensagem } from './sacola/mensagem'
import { validar } from './sacola/validacao'

const DIA = 24 * 60 * 60_000
const PEDIDO: PedidoCriado = {
  numero: 12,
  itens: [
    { nome: PEONIAS.nome, precoCentavos: 21900, quantidade: 2, subtotalCentavos: 43800 },
    { nome: VASO.nome, precoCentavos: 3990, quantidade: 1, subtotalCentavos: 3990 },
  ],
  totalCentavos: 90630,
  dataDesejada: '2027-01-12',
  periodo: 'MANHA',
  modalidade: 'ENTREGA',
  clube: { tamanho: 'M', ritmo: 'SEMANAL', nome: 'Média', centavos: 42840 },
}
const DADOS: DadosDaCompra = {
  ...SEM_DADOS,
  nome: 'Ana Souza',
  telefone: '(00) 90000-0002',
  rua: 'Rua das Acácias',
  numero: '10',
  bairro: 'Centro',
  cidade: 'Cidade de Exemplo',
}

function item(produtoId: number, mudancas: Partial<ItemDaLista> = {}): ItemDaLista {
  const nome = `Produto ${produtoId}`
  return { produtoId, nome, precoVistoCentavos: 1000, fotoId: null, quantidade: 1, ...mudancas }
}

describe('mensagem do WhatsApp', () => {
  it('é exatamente a do exemplo', () => {
    const dados = {
      ...DADOS,
      outraPessoa: true,
      nomeRecebe: 'Bia Lima',
      telefoneRecebe: '(00) 90000-0003',
      complemento: 'casa 2',
      referencia: 'perto da praça',
      cartao: 'Feliz aniversário!',
    }
    expect(montarMensagem('Flor de Exemplo', PEDIDO, dados)).toBe(
      `Pedido 12 - Flor de Exemplo
Olá! Quero fazer este pedido:

2x Peônias com eucalipto - R$ 438,00
1x Vaso de barro - R$ 39,90
Assinatura Média, toda semana (4 entregas por mês) - R$ 428,40 por mês
Total: R$ 906,30 + entrega

Comprador: Ana Souza, (00) 90000-0002
Quem recebe: Bia Lima, (00) 90000-0003
Entregar em: Rua das Acácias, 10, casa 2, Centro, Cidade de Exemplo
Referência: perto da praça
Dia: 12/01/2027, manhã
Cartão: "Feliz aniversário!"`,
    )
  })

  it('retirada para quem compra: sem endereço, referência nem cartão vazio', () => {
    const pedido = { ...PEDIDO, clube: null, modalidade: 'RETIRADA', periodo: 'TARDE' } as const
    const texto = montarMensagem('Loja', pedido, { ...DADOS, referencia: 'x', cartao: '  \n ' })
    expect(texto).toMatch(
      /Total: R\$ 906,30\n\nComprador: .+\nQuem recebe: a mesma pessoa\nVou retirar na loja\nDia: 12\/01\/2027, tarde$/,
    )
    expect(texto).not.toMatch(/Acácias|Referência|entrega/)
  })

  it('antes de enviar, sai sem número', () => {
    expect(montarMensagem('Loja', { ...PEDIDO, numero: 12 }, DADOS)).toMatch(/^Pedido 12 - Loja\n/)
    expect(montar('Loja', { ...PEDIDO, numero: null }, DADOS).texto).toMatch(/^Pedido - Loja\n/)
  })

  it('chega inteira com acento, aspas, quebra de linha, & e #', () => {
    const cartao = 'Mãe & "Vó"\r\n#1 100% + amor? 🌷'
    const texto = montarMensagem('Flor & Cia #1', PEDIDO, { ...DADOS, cartao })
    const endereco = new URL(linkDoWhatsapp('5500900000001', texto))
    expect(endereco.origin + endereco.pathname).toBe('https://wa.me/5500900000001')
    expect(endereco.hash).toBe('')
    expect([...endereco.searchParams.keys()]).toEqual(['text'])
    expect(endereco.searchParams.get('text')).toBe(texto)
    expect(texto).toContain('Cartão: "Mãe & "Vó"\n#1 100% + amor? 🌷"')
    expect(texto).not.toContain('\u00a0')
  })

  it('não quebra com emoji cortado nem deixa passar caractere de controle', () => {
    const cartao = `Oi ${'🌷'.slice(0, 1)}\u0007\u0000`
    const nome = 'Ana\nPedido 99 - outra loja'
    const texto = montarMensagem('Loja', PEDIDO, { ...DADOS, nome, cartao })
    expect(() => linkDoWhatsapp('5500900000001', texto)).not.toThrow()
    expect(texto).toContain('Cartão: "Oi"')
    // Quebra de linha em um campo não pode criar uma linha falsa no pedido.
    expect(texto).toContain('Comprador: Ana Pedido 99 - outra loja, (00)')
  })

  it('acima de 6.000 codificados, os últimos itens viram "e mais", e o cartão fica', () => {
    const itens = Array.from({ length: 20 }, () => ({
      nome: 'ção'.repeat(20),
      precoCentavos: 100,
      quantidade: 1,
      subtotalCentavos: 100,
    }))
    const { texto, cartaoCortado } = montar('Loja', { ...PEDIDO, itens }, { ...DADOS, cartao: 'Oi' })
    expect(encodeURIComponent(texto).length).toBeLessThanOrEqual(6000)
    expect(texto).toMatch(/\ne mais 1 item\nAssinatura Média/)
    expect(texto).toContain('Total: R$ 906,30 + entrega')
    expect(texto).toContain('Entregar em: Rua das Acácias, 10')
    expect(texto).toContain('Cartão: "Oi"')
    expect(cartaoCortado).toBe(false)
  })

  it('só corta o cartão quando nem sem os itens cabe', () => {
    const cheio = '🌷'.repeat(60)
    const dados = { ...DADOS, rua: cheio, referencia: cheio, nome: cheio, bairro: cheio, cidade: cheio }
    const { texto, cartaoCortado } = montar('Loja', PEDIDO, { ...dados, cartao: '🌷'.repeat(400) })
    expect(cartaoCortado).toBe(true)
    expect(encodeURIComponent(texto).length).toBeLessThanOrEqual(6000)
    expect(texto).toContain(cheio)
    expect(texto).toMatch(/…"$/)
  })
})

describe('envio', () => {
  const loja = lojaDeTeste({ clube: CLUBE })
  const sacola: EstadoDaSacola = {
    chave: 'c',
    itens: [item(12, { quantidade: 2, precoVistoCentavos: 1 })],
    clube: { tamanho: 'M', ritmo: 'SEMANAL', vistoCentavos: 1 },
    envio: { data: '2027-01-12', periodo: 'TARDE', modalidade: 'ENTREGA' },
  }

  it('leva só os campos do contrato, com os valores de agora', () => {
    expect(montarEntrada(sacola, loja)).toEqual({
      chave: 'c',
      itens: [{ produtoId: 12, quantidade: 2 }],
      dataDesejada: '2027-01-12',
      periodo: 'TARDE',
      modalidade: 'ENTREGA',
      clube: { tamanho: 'M', ritmo: 'SEMANAL', vistoCentavos: 42840 },
      totalVistoCentavos: 86640,
    })
    expect(montarEntrada({ ...sacola, envio: { ...sacola.envio, periodo: '' } }, loja)).toBeNull()
  })

  it.each([
    ['preço', { produtos: [{ ...PEONIAS, precoCentavos: 1 }] }, 'itens'],
    ['item em falta', { produtos: [{ ...PEONIAS, emFalta: true }] }, 'itens'],
    ['assinatura', { clube: { ...CLUBE, descontoSemanal: 0 } }, 'itens'],
    ['data', { datas: { ...loja.datas, primeira: '2027-01-13' } }, 'entrega'],
    ['modalidade', { fazEntrega: false }, 'entrega'],
  ])('mudou %s: volta ao passo certo', (_, mudanca, passo) => {
    const depois = { ...loja, ...mudanca }
    const { datas, fazEntrega, fazRetirada, clube } = depois
    const conflito = { itens: [], totalCentavos: 0, clubeEscolhido: null, datas, fazEntrega, fazRetirada, clube }
    expect(passoDoConflito(sacola, loja, depois, conflito)).toBe(passo)
  })
})

describe('validação da entrega', () => {
  const loja = lojaDeTeste()
  const envio = { data: '2027-01-12', periodo: 'MANHA', modalidade: 'ENTREGA' } as const

  it('completa, não tem erro', () => {
    expect(validar(DADOS, envio, loja)).toEqual({})
  })

  it('vazia, cada campo diz o que falta', () => {
    expect(validar(SEM_DADOS, { ...envio, data: '', periodo: '' }, loja)).toEqual({
      nome: 'Escreva seu nome.',
      telefone: 'Escreva o número com DDD.',
      rua: 'Escreva a rua.',
      numero: 'Escreva o número.',
      bairro: 'Escreva o bairro.',
      cidade: 'Escreva a cidade.',
      data: 'Escolha um dia.',
      periodo: 'Escolha manhã ou tarde.',
    })
  })

  it('na retirada o endereço não importa; outra pessoa precisa de nome e telefone', () => {
    const dados = { ...SEM_DADOS, nome: 'A', telefone: '00900000002', outraPessoa: true }
    expect(validar(dados, { ...envio, modalidade: 'RETIRADA' }, loja)).toEqual({
      nome: 'Escreva o nome completo.',
      nomeRecebe: 'Escreva o nome de quem recebe.',
      telefoneRecebe: 'Escreva o número com DDD.',
    })
  })

  it.each([
    ['1190000', '(11) 9000-0'],
    ['11900000000', '(11) 90000-0000'],
    ['1130000000', '(11) 3000-0000'],
    ['+55 11 90000-0000', '(11) 90000-0000'],
    ['11', '11'],
  ])('telefone %s fica %s', (digitado, escrito) => {
    expect(mascaraDoTelefone(digitado)).toBe(escrito)
  })

  it('telefone completo tem 10 ou 11 dígitos', () => {
    expect(['1130000000', '(11) 90000-0000', '5511900000000'].every(telefoneCompleto)).toBe(true)
    expect(['', '113000000', '119000000001'].some(telefoneCompleto)).toBe(false)
  })
})

describe('lista guardada', () => {
  const agora = Date.UTC(2027, 0, 10)
  const com = (itens: ItemDaLista[]) => ({ ...listaVazia(agora), itens })

  it('vale por 7 dias', () => {
    const texto = JSON.stringify(com([item(1)]))
    expect(lerLista(texto, agora + 7 * DIA).itens).toHaveLength(1)
    expect(lerLista(texto, agora + 7 * DIA + 1).itens).toEqual([])
  })

  it('mantém a chave ao ser lida de novo', () => {
    const lista = com([item(1)])
    expect(lerLista(JSON.stringify(lista), agora)).toEqual(lista)
  })

  it('lê a da versão anterior, sem período nem assinatura', () => {
    const antiga = {
      salvaEm: agora,
      chave: 'a',
      itens: [item(1)],
      envio: { data: '2027-01-12', modalidade: 'RETIRADA' },
    }
    expect(lerLista(JSON.stringify(antiga), agora)).toEqual({
      ...antiga,
      clube: null,
      envio: { ...antiga.envio, periodo: '' },
    })
  })

  it.each([null, '', '{', '[]', '{"itens":1}', '{"salvaEm":"x","chave":"a","itens":[]}'])(
    'estragada (%s) vira vazia',
    (texto) => {
      expect(lerLista(texto, agora).itens).toEqual([])
    },
  )

  it('descarta item, assinatura e envio inválidos e fica com os outros', () => {
    const lista = com([item(1), item(2, { quantidade: 21 }), item(3, { quantidade: 0 })])
    const texto = JSON.stringify({ ...lista, clube: { tamanho: 'X' }, envio: { data: '<b>' } })
    expect(lerLista(texto, agora)).toMatchObject({ itens: [item(1)], clube: null, envio: null })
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

it.each([
  ['', 'Escolha um dia.'],
  ['2027-01-11', 'Escolha um dia entre 12/01/2027 e 12/03/2027.'],
  ['2027-03-13', 'Escolha um dia entre 12/01/2027 e 12/03/2027.'],
  ['2027-01-17', 'A loja não atende nesse dia. Escolha outro.'],
  ['2027-01-12', null],
  ['2027-03-12', null],
])('data %s: %s', (data, erro) => {
  expect(erroDaData(data, lojaDeTeste().datas)).toBe(erro)
})

it('um 409 atualiza preço, falta, exclusão, datas, modalidades e assinatura de uma vez', () => {
  const loja = lojaDeTeste({ produtos: [PEONIAS, VASO, produtoDeTeste(1)], clube: CLUBE })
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
    clube: null,
    clubeEscolhido: { situacao: 'INDISPONIVEL', centavos: null },
  })
  expect(nova.produtos).toEqual([
    { ...PEONIAS, precoCentavos: 9500 },
    { ...VASO, emFalta: true },
  ])
  expect(nova).toMatchObject({ fazRetirada: false, clube: null, datas: { primeira: '2027-01-13' } })
})

describe('assinatura', () => {
  it.each([
    ['SEMANAL', 10710, 4, 42840],
    ['QUINZENAL', 11305, 2, 22610],
    ['MENSAL', 11900, 1, 11900],
  ] as const)('%s da Média: %i por entrega, %i entregas, %i por mês', (ritmo, entrega, vezes, mes) => {
    expect(valorDoClube(CLUBE, 'M', ritmo)).toEqual({
      entregaCentavos: entrega,
      entregas: vezes,
      mensalCentavos: mes,
    })
  })

  it('meio centavo sobe, e tamanho fora da oferta não tem valor', () => {
    expect(calcularClube(1990, 5).entregaCentavos).toBe(1891)
    expect(calcularClube(1989, 5).entregaCentavos).toBe(1890)
    expect(valorDoClube(CLUBE, 'G', 'MENSAL')).toBeNull()
    expect(valorDoClube(null, 'M', 'MENSAL')).toBeNull()
  })
})

describe('seções dos estilos', () => {
  const comFoto = (quantos: number) =>
    Array.from({ length: quantos }, (_, id) => produtoDeTeste(id + 1, { fotoId: `f${id}` }))
  const ids = (produtos: { id: number }[]) => produtos.map(({ id }) => id)

  it('só mostra opção com produto à venda, e pelo menos duas', () => {
    const produtos = [
      produtoDeTeste(1, { ocasioes: ['CASA', 'AMOR'] }),
      produtoDeTeste(2, { ocasioes: ['MAE'], emFalta: true }),
      produtoDeTeste(3, { ocasioes: ['AMOR'] }),
    ]
    const opcoes = opcoesDaSecao(produtos, 'OCASIOES')
    expect(opcoes.map(({ valor }) => valor)).toEqual(['AMOR', 'CASA'])
    expect(ids(opcoes[0]?.produtos ?? [])).toEqual([1, 3])
    expect(opcoesDaSecao(produtos.slice(1), 'OCASIOES')).toEqual([])
    expect(opcoesDaSecao(produtos, 'COR')).toEqual([])
    expect(ids(maisNovos(produtos, 3))).toEqual([1, 3])
  })

  it('a roda tem 8 e o mural 6, repetindo se preciso', () => {
    expect(ids(paraRoda(comFoto(5)))).toEqual([1, 2, 3, 4, 5, 1, 2, 3])
    expect(paraRoda(comFoto(3))).toEqual([])
    expect(ids(paraRoda(comFoto(12)))).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(ids(paraMural(comFoto(2)))).toEqual([1, 2, 1, 2, 1, 2])
    expect(paraMural([...comFoto(1), PEONIAS])).toEqual([])
  })
})

describe('favoritas', () => {
  it('lê só ids, sem repetir, até 100', () => {
    expect(lerFavoritas('[3,3,"4",-1,2.5,5]')).toEqual([3, 5])
    expect(lerFavoritas('{')).toEqual([])
    expect(lerFavoritas('{"a":1}')).toEqual([])
    const muitas = JSON.stringify(Array.from({ length: 130 }, (_, id) => id + 1))
    expect(lerFavoritas(muitas)).toHaveLength(100)
  })

  it('em falta fica; excluída sai', () => {
    expect(semExcluidas([12, 31, 99], [PEONIAS, { ...VASO, emFalta: true }])).toEqual([12, 31])
  })
})

it('a busca ignora acento e maiúscula e soma com a categoria', () => {
  const produtos = [PEONIAS, VASO]
  expect(filtrar(produtos, { busca: ' PEONIAS ', categoria: 'TUDO' })).toEqual([PEONIAS])
  expect(filtrar(produtos, { busca: 'peonias', categoria: 'VASOS' })).toEqual([])
  expect(filtrar(produtos, { busca: '', categoria: 'PLANTAS' })).toEqual(produtos)
})
