import { afterEach, describe, expect, it, vi } from 'vitest'
import { copiar } from './copiar'
import { dataComSemana, diaEMes, formatarData, formatarDias, formatarInstante } from './datas'
import { formatarPreco, lerPreco, precoNaMensagem, precoNoCampo } from './preco'
import { erroDoSlug, sugerirSlug } from './slug'
import { contar, normalizar, semHttps } from './texto'
import { formatarWhatsapp, lerWhatsapp, linkDoWhatsapp } from './whatsapp'

describe('preço', () => {
  it.each([
    ['89,90', 8990],
    ['1.249,90', 124990],
    ['1249,90', 124990],
    ['89', 8900],
    ['R$ 89,90', 8990],
    ['R$\u00a089,90', 8990],
    ['r$89,9', 8990],
    [' 0,01 ', 1],
    ['9.999,99', 999999],
    ['12.000', 1200000],
  ])('lê %j', (texto, centavos) => {
    expect(lerPreco(texto)).toBe(centavos)
  })

  it.each(['', '  ', 'R$', '0', '0,00', '-5', '89.90', '1.24,90', '12.34.567', '89,901', '8 9', 'dez', '1,2,3', '1e3', ',90'])(
    'recusa %j',
    (texto) => {
      expect(lerPreco(texto)).toBeNull()
    },
  )

  it('mostra com milhar, centavos e espaço que não quebra', () => {
    expect(formatarPreco(124990)).toBe('R$\u00a01.249,90')
    expect(precoNaMensagem(43800)).toBe('R$ 438,00')
    expect(precoNoCampo(8990)).toBe('89,90')
    expect(lerPreco(precoNoCampo(124990))).toBe(124990)
  })
})

describe('endereço sugerido', () => {
  it.each([
    ['Horto das Acácias', 'hortodasacacias'],
    ['  Ateliê Pétala & Cia. ', 'ateliepetalacia'],
    ['São João 2', 'saojoao2'],
    ['Flôr-de_Açúcar', 'flordeacucar'],
    ['花', ''],
  ])('%j vira %j', (nome, slug) => {
    expect(sugerirSlug(nome)).toBe(slug)
  })

  it('corta em 40 caracteres', () => {
    expect(sugerirSlug('a'.repeat(50))).toHaveLength(40)
  })

  it('recusa curto e reservado', () => {
    expect(erroDoSlug('ab')).toBe('Use pelo menos 3 letras ou números.')
    expect(erroDoSlug('painel')).toBe('Este endereço é reservado pelo sistema. Escolha outro.')
    expect(erroDoSlug('hortodasacacias')).toBeNull()
  })
})

describe('datas', () => {
  it('não muda de dia por causa do fuso', () => {
    expect(formatarData('2027-01-12')).toBe('12/01/2027')
    expect(diaEMes('2027-01-01')).toBe('01/01')
    expect(dataComSemana('2027-01-13')).toBe('quarta, 13/01/2027')
    expect(dataComSemana('2027-01-17')).toBe('domingo, 17/01/2027')
  })

  it('mostra o instante no horário de São Paulo', () => {
    expect(formatarInstante('2027-01-12T17:32:00Z')).toBe('12/01/2027, 14:32')
    expect(formatarInstante('2027-01-01T02:59:00Z')).toBe('31/12/2026, 23:59')
    expect(formatarInstante('2027-01-01T03:00:00Z')).toBe('01/01/2027, 00:00')
  })

  it('resume os dias de atendimento', () => {
    expect(formatarDias(['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB', 'DOM'])).toBe('todos os dias')
    expect(formatarDias(['SAB', 'SEG', 'TER', 'QUA', 'QUI', 'SEX'])).toBe('segunda a sábado')
    expect(formatarDias(['SEG', 'QUA', 'SEX'])).toBe('segunda, quarta e sexta')
    expect(formatarDias(['SAB', 'DOM'])).toBe('sábado e domingo')
    expect(formatarDias(['TER'])).toBe('terça')
  })
})

describe('whatsapp', () => {
  it('lê com e sem 55 e recusa número sem DDD', () => {
    expect(lerWhatsapp('(00) 90000-0001')).toBe('5500900000001')
    expect(lerWhatsapp('+55 00 90000-0001')).toBe('5500900000001')
    expect(lerWhatsapp('0030000001')).toBe('550030000001')
    expect(lerWhatsapp('90000-0001')).toBeNull()
    expect(lerWhatsapp('')).toBeNull()
  })

  it('mostra com 11 e 10 dígitos', () => {
    expect(formatarWhatsapp('5500900000001')).toBe('(00) 90000-0001')
    expect(formatarWhatsapp('550030000001')).toBe('(00) 3000-0001')
  })

  it('a mensagem chega inteira pelo link', () => {
    const mensagem = 'Cartão: "Você & eu #1 100%"\nAté já + beijos'
    const link = new URL(linkDoWhatsapp('5500900000001', mensagem))
    expect(link.pathname).toBe('/5500900000001')
    expect(link.searchParams.get('text')).toBe(mensagem)
  })
})

describe('texto', () => {
  it('normaliza, conta e tira o https', () => {
    expect(normalizar(' Peônia ÇÃO')).toBe('peonia cao')
    expect(contar(1, 'produto', 'produtos')).toBe('1 produto')
    expect(contar(0, 'produto', 'produtos')).toBe('0 produtos')
    expect(semHttps('https://flor.exemplo.com')).toBe('flor.exemplo.com')
  })
})

describe('copiar', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sem navigator.clipboard, copia pela seleção e limpa a página', async () => {
    vi.stubGlobal('navigator', {})
    const comando = vi.fn(() => true)
    document.execCommand = comando
    expect(await copiar('oi')).toBe(true)
    expect(comando).toHaveBeenCalledWith('copy')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('devolve false quando nada funciona', async () => {
    vi.stubGlobal('navigator', {})
    document.execCommand = () => false
    expect(await copiar('oi')).toBe(false)
  })
})
