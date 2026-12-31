import { describe, expect, it } from 'vitest'
import { COMBINACOES, combinacaoDasCores, JARDIM } from './combinacoes'
import { avaliarLeitura, contraste, corDoTextoDoBotao } from './contraste'
import { aplicarTema } from './tema'

// Medidas de DESIGN.md.
const MEDIDAS = {
  JARDIM: { fundo: 10.48, botao: 7.48, preco: 6.07 },
  PETALA: { fundo: 10.65, botao: 7.07, preco: 5.77 },
  MATA: { fundo: 11.88, botao: 7.96, preco: 7.96 },
  SOL: { fundo: 10.88, botao: 7.35, preco: 6.16 },
}

describe.each(COMBINACOES)('combinação $nome', ({ id, cores }) => {
  it('tem o contraste medido no design', () => {
    expect(contraste(cores.texto, cores.fundo)).toBeCloseTo(MEDIDAS[id].fundo, 2)
    expect(contraste(corDoTextoDoBotao(cores), cores.botao)).toBeCloseTo(MEDIDAS[id].botao, 2)
    expect(contraste(cores.preco, cores.papel)).toBeCloseTo(MEDIDAS[id].preco, 2)
    expect(avaliarLeitura(cores)).toEqual({ nivel: 'boa', pares: [], escurecer: [] })
  })

  it('só a Mata usa papel no texto do botão', () => {
    expect(corDoTextoDoBotao(cores)).toBe(id === 'MATA' ? cores.papel : cores.texto)
  })

  it('é reconhecida pelas cores exatas', () => {
    expect(combinacaoDasCores({ ...cores, fundo: cores.fundo.toUpperCase() })?.id).toBe(id)
    expect(combinacaoDasCores({ ...cores, fundo: '#123456' })).toBeUndefined()
  })
})

describe('leitura', () => {
  it('preto no branco dá 21', () => {
    expect(contraste('#000000', '#ffffff')).toBe(21)
  })

  it('abaixo de 4,5 avisa e deixa salvar', () => {
    // 4,48 e 4,54: um passo de cada lado do limite.
    const claro = { ...JARDIM.cores, papel: '#ffffff', preco: '#777777' }
    expect(avaliarLeitura(claro)).toEqual({
      nivel: 'dificil',
      pares: ['preços'],
      escurecer: ['Preços'],
    })
    expect(avaliarLeitura({ ...claro, preco: '#767676' }).nivel).toBe('boa')
  })

  it('abaixo de 3 não deixa salvar e só cita os que não aparecem', () => {
    const apagado = { ...JARDIM.cores, papel: '#ffffff', preco: '#cccccc', texto: '#767676' }
    const leitura = avaliarLeitura(apagado)
    expect(leitura.nivel).toBe('ruim')
    expect(leitura.pares).toContain('preços')
    expect(leitura.pares).not.toContain('textos')
    expect(leitura.escurecer).toContain('Preços')
  })

  it('empate usa a cor do texto', () => {
    const igual = { ...JARDIM.cores, papel: '#463729', texto: '#463729' }
    expect(corDoTextoDoBotao(igual)).toBe(igual.texto)
  })
})

it('aplica as variáveis no elemento, com unidade e aspas', () => {
  const elemento = document.createElement('div')
  aplicarTema(elemento, { cores: JARDIM.cores, letra: 'ITALIANA', cantos: 26 })
  expect(elemento.style.getPropertyValue('--cantos')).toBe('26px')
  expect(elemento.style.getPropertyValue('--letra-titulo')).toBe('"Italiana"')
  expect(elemento.style.getPropertyValue('--texto-botao')).toBe('#463729')
  expect(elemento.style.getPropertyValue('--linha')).toBe('')
})
