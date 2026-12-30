/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { avaliarLeitura, contraste, textoSobre } from './contraste'
import { combinacaoDasCores, COMBINACOES, ESTILOS, LISTA_DE_ESTILOS, NOMES_DAS_CORES } from './estilos'
import { LETRAS } from './letras'
import { aplicarTemaNeutro, limparTema } from './neutro'
import { aplicarTema } from './tema'

const { cores: VINHO } = ESTILOS.PETALA

describe.each(COMBINACOES)('combinação $nome', ({ nome, cores }) => {
  it('todo texto passa de 4,5', () => {
    expect(avaliarLeitura(cores)).toEqual({})
    for (const cor of ['faixa', 'botao', 'abertura', 'preco'] as const) {
      expect(contraste(textoSobre(cores[cor], cores), cores[cor])).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('é reconhecida pelas cores exatas', () => {
    expect(combinacaoDasCores({ ...cores, fundo: cores.fundo.toUpperCase() })?.nome).toBe(nome)
    expect(combinacaoDasCores({ ...cores, fundo: '#123456' })).toBeUndefined()
  })
})

it('são seis estilos, nove combinações de nomes diferentes e oito cores', () => {
  expect(LISTA_DE_ESTILOS.map(({ id }) => id)).toEqual([
    'PETALA', 'MATA', 'CORES', 'TRACO', 'NOITE', 'RODA',
  ])
  expect(new Set(COMBINACOES.map(({ nome }) => nome)).size).toBe(9)
  expect(NOMES_DAS_CORES).toHaveLength(8)
})

describe('leitura', () => {
  it('preto no branco dá 21', () => {
    expect(contraste('#000000', '#ffffff')).toBe(21)
  })

  it('o limite é 4,5, sem arredondar', () => {
    // 4,48 e 4,54: um passo de cada lado do limite.
    const claro = { ...VINHO, papel: '#ffffff', preco: '#777777' }
    expect(avaliarLeitura(claro)).toEqual({ preco: 'ruim' })
    expect(avaliarLeitura({ ...claro, preco: '#767676' })).toEqual({})
  })

  it('aponta só as cores que não aparecem', () => {
    const apagado = { ...VINHO, papel: '#ffffff', fundo: '#ffffff', preco: '#cccccc' }
    expect(avaliarLeitura(apagado)).toEqual({ preco: 'ruim' })
    expect(avaliarLeitura({ ...apagado, texto: '#cccccc' })).toHaveProperty('texto')
  })

  it('no empate, usa a cor do texto', () => {
    const igual = { ...VINHO, papel: '#463729', texto: '#463729', abertura: '#463729' }
    expect(textoSobre(igual.botao, igual)).toBe(igual.texto)
  })
})

it('aplica as variáveis no elemento, com unidade e aspas', () => {
  const elemento = document.createElement('div')
  aplicarTemaNeutro(elemento)
  expect(elemento.style.getPropertyValue('--linha')).toBe('#ececec')
  aplicarTema(elemento, { cores: VINHO, letra: 'ITALIANA', cantos: 26 })
  const valor = (nome: string) => elemento.style.getPropertyValue(nome)
  expect(valor('--cantos')).toBe('26px')
  expect(valor('--letra-titulo')).toBe('"Italiana"')
  expect(valor('--texto-botao')).toBe('#ffffff')
  expect(valor('--texto-abertura')).toBe('#ffffff')
  expect(valor('--linha')).toBe('')
  limparTema(elemento)
  expect(elemento.getAttribute('style')).toBeNull()
})

it('no estilo escuro, os erros também ficam legíveis', () => {
  const elemento = document.createElement('div')
  aplicarTema(elemento, ESTILOS.NOITE)
  const valor = (nome: string) => elemento.style.getPropertyValue(nome)
  expect(valor('color-scheme')).toBe('dark')
  expect(contraste(valor('--erro'), ESTILOS.NOITE.cores.papel)).toBeGreaterThanOrEqual(4.5)
  expect(contraste(valor('--erro'), valor('--erro-claro'))).toBeGreaterThanOrEqual(4.5)
})

it.each([
  ['POIRET', 'poiret-one'],
  ['TILTNEON', 'tilt-neon'],
  ['SHRIKHAND', 'shrikhand'],
] as const)('a letra %s usa o nome da família que o arquivo declara', (letra, pacote) => {
  const css = readFileSync(`node_modules/@fontsource/${pacote}/latin-400.css`, 'utf8')
  expect(css).toContain(`font-family: '${LETRAS[letra].nome}'`)
  // á, ç, ê, õ: U+00E1, U+00E7, U+00EA e U+00F5.
  expect(css).toContain('U+A0-FF')
})
