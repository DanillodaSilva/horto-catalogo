import { act, fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Luz } from '../../../api/tipos'
import { ContextoDaLoja } from '../../comum/useLoja'
import { lojaDeTeste, produtoDeTeste } from '../../dadosDeTeste'
import { paraPagina } from '../../filtro'
import { desenhar, duracaoAoSoltar, lugarComFolga, posicaoNoPonto, quantoFalta } from './luzes'
import { Luz as SecaoDaLuz } from './Luz'
import mata from './index'

describe('contas da bola', () => {
  const redondo = (posicao: number) =>
    Object.fromEntries(
      Object.entries(desenhar(posicao)).map(([nome, valor]) => [
        nome,
        typeof valor === 'number' ? Number(valor.toFixed(3)) + 0 : valor,
      ]),
    )

  it('desenha a lua, o nascer e o sol nos cinco pontos', () => {
    expect(redondo(0)).toMatchObject({ lua: 1, subidaDaLua: 0, frio: 0.35, sol: 0, desvioDoSol: 70, quente: 0, raios: 0 })
    expect(redondo(0.45)).toMatchObject({ lua: 1, frio: 0.233, sol: 0.167, desvioDoSol: 63, amarelo: 0, quente: 0 })
    expect(redondo(1.5)).toMatchObject({ lua: 0.125, subidaDaLua: 26.25, frio: 0, sol: 1, desvioDoSol: 14, amarelo: 0.111, raios: 0, escalaDosRaios: 0.6, quente: 0.333, escalaDoQuente: 0.667 })
    expect(redondo(2.55)).toMatchObject({ lua: 0, desvioDoSol: 0, amarelo: 0.889, raios: 1, giroDosRaios: 30, quente: 0.8 })
    expect(redondo(3)).toMatchObject({ lua: 0, frio: 0, sol: 1, desvioDoSol: 0, amarelo: 1, raios: 1, escalaDosRaios: 1, quente: 1, escalaDoQuente: 1 })
    expect(desenhar(1.5).fundos).toEqual([1, 1, 0.5, 0])
    expect(desenhar(3).fundos).toEqual([1, 1, 1, 1])
  })

  it('na fronteira não pisca, e pula as posições sem planta', () => {
    const todas = [0, 1, 2, 3]
    let lugar = 1
    const trocas = [1.45, 1.55, 1.45, 1.59, 1.61, 1.5, 1.41, 1.55, 1.39].map(
      (posicao) => (lugar = lugarComFolga(todas, lugar, posicao)),
    )
    expect(trocas).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 1])
    expect(lugarComFolga(todas, 0, 3)).toBe(3)
    expect(lugarComFolga(todas, 0, 1.55)).toBe(1)
    // Entre 0 e 3, o meio é 1,5.
    expect(lugarComFolga([0, 3], 0, 1.55)).toBe(0)
    expect(lugarComFolga([0, 3], 0, 1.65)).toBe(3)
    expect(lugarComFolga([0, 3], 3, 1.45)).toBe(3)
  })

  it('o centro vai de 23 até 23 antes do fim, e o deslize freia', () => {
    expect([0, 23, 173, 323, 999].map((x) => posicaoNoPonto(x, 346))).toEqual([0, 0, 1.5, 3, 3])
    expect(posicaoNoPonto(10, 0)).toBe(0)
    expect(quantoFalta(175, 350)).toBe(0.125)
    expect(quantoFalta(400, 350)).toBe(0)
    expect(duracaoAoSoltar(0.25)).toBe(255)
    expect(duracaoAoSoltar(-2)).toBe(350)
  })
})

/* ---------- contraste, com as cores que estão no CSS ---------- */

type Rgb = [number, number, number]
const CSS = readFileSync('src/loja/estilos/mata/mata.css', 'utf8')
function corDe(regra: string): Rgb {
  const corpo = CSS.slice(CSS.indexOf(`${regra} {`)).split('}')[0] ?? ''
  const cor = /(?:background|color): #([0-9a-f]{3,6});/.exec(corpo)?.[1] ?? ''
  const hex = cor.length === 3 ? cor.replace(/./g, '$&$&') : cor
  expect(hex, regra).toHaveLength(6)
  return [0, 2, 4].map((em) => parseInt(hex.slice(em, em + 2), 16)) as Rgb
}
function brilho([r, g, b]: Rgb) {
  const canal = (valor: number) =>
    valor / 255 <= 0.04045 ? valor / 255 / 12.92 : ((valor / 255 + 0.055) / 1.055) ** 2.4
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b)
}
function contraste(a: Rgb, b: Rgb) {
  const [claro, escuro] = [brilho(a), brilho(b)].sort((x, y) => y - x) as [number, number]
  return (claro + 0.05) / (escuro + 0.05)
}

it('o texto passa de 4,5 nos 31 pontos do caminho', () => {
  const fundos = ['.luz-fundos span', ...[2, 3, 4].map((n) => `.luz-fundos span:nth-child(${n})`)].map(corDe)
  const claro = corDe('.luz')
  const escuro = corDe('.luz[data-clara]')
  const medidas = Array.from({ length: 31 }, (_, decimo) => {
    const { fundos: opacidades, textoEscuro } = desenhar(decimo / 10)
    const fundo = fundos.reduce<Rgb>(
      (baixo, cor, indice) =>
        baixo.map((valor, canal) => valor + ((cor[canal] ?? 0) - valor) * (opacidades[indice] ?? 0)) as Rgb,
      [0, 0, 0],
    )
    return contraste(fundo, textoEscuro ? escuro : claro)
  })
  expect(medidas).toHaveLength(31)
  expect(Math.min(...medidas)).toBeGreaterThanOrEqual(4.5)
  // A cor escolhida é a melhor das duas de cada lado da troca.
  expect(medidas[0]).toBeCloseTo(16.4, 0)
  expect(medidas[30]).toBeCloseTo(15.6, 0)
})

/* ---------- na tela ---------- */

type Quadro = (agora: number) => void
let quadros: Map<number, Quadro>
let agora: number

/** Linha de 346 px: cada posição a 100 px da outra, a primeira em 23. */
const LARGURA = 346
const xDe = (posicao: number) => 23 + posicao * 100

beforeEach(() => {
  quadros = new Map()
  agora = 0
  let ultimo = 0
  vi.spyOn(performance, 'now').mockImplementation(() => agora)
  vi.stubGlobal('requestAnimationFrame', (quadro: Quadro) => {
    quadros.set(++ultimo, quadro)
    return ultimo
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => quadros.delete(id))
  const preso = new Set<number>()
  Object.assign(HTMLElement.prototype, {
    setPointerCapture: (id: number) => preso.add(id),
    hasPointerCapture: (id: number) => preso.has(id),
    releasePointerCapture: (id: number) => preso.delete(id),
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, width: LARGURA } as DOMRect)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function passar(ms: number) {
  act(() => {
    for (let resta = ms; resta > 0; resta -= 10) {
      agora += 10
      const atuais = [...quadros.values()]
      quadros.clear()
      atuais.forEach((quadro) => quadro(agora))
    }
  })
}

const PLANTAS: [string, Luz][] = [
  ['Zamioculca', 'SOMBRA'],
  ['Jiboia', 'CLARO'],
  ['Lavanda', 'MANHA'],
  ['Cacto', 'PLENO'],
]

function abrir(quais = PLANTAS) {
  const publica = lojaDeTeste({
    produtos: quais.map(([nome, luz], indice) => produtoDeTeste(indice + 1, { nome, luz: [luz] })),
  })
  const nada = vi.fn()
  const loja = paraPagina(publica)
  render(
    <ContextoDaLoja
      value={{
        loja, publica, estilo: mata, previa: false, abrirProduto: nada, porNaSacola: nada,
        porAssinatura: nada, abrirSacola: nada, abrirFavoritas: nada, chuva: nada,
      }}
    >
      <SecaoDaLuz />
    </ContextoDaLoja>,
  )
  passar(20)
}

const caixa = () => document.querySelector('.luz-controle') as HTMLElement
const controle = () => screen.getByRole<HTMLInputElement>('slider')
const planta = () => document.querySelector('.luz-plantas strong')?.textContent
const anuncio = () => document.querySelector('.luz [aria-live]')?.textContent
/** Onde a bola está, de 0 a 3. */
function posicao() {
  const trilho = document.querySelector<HTMLElement>('.luz-trilho')
  const parte = Number(/translateX\((.+)%\)/.exec(trilho?.style.transform ?? '')?.[1])
  return Number((parte * 0.03).toFixed(4))
}
type Tipo = 'Down' | 'Move' | 'Up' | 'Cancel'
function ponteiro(tipo: Tipo, onde: number, mais: PointerEventInit = {}) {
  const evento = new PointerEvent(`pointer${tipo.toLowerCase()}`, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse',
    buttons: tipo === 'Up' ? 0 : 1, clientX: xDe(onde), ...mais,
  })
  fireEvent(caixa(), evento)
}

describe('bola na tela', () => {
  it('fica embaixo do ponteiro em todo quadro e guarda onde foi agarrada', () => {
    abrir()
    expect(posicao()).toBeCloseTo(1)
    ponteiro('Down', 1.1)
    passar(10)
    expect(posicao()).toBeCloseTo(1)
    for (const onde of [1.3, 1.9, 2.6, 0.8]) {
      ponteiro('Move', onde)
      passar(10)
      expect(posicao()).toBeCloseTo(onde - 0.1)
    }
    // Fora da linha, para na ponta.
    ponteiro('Move', 9)
    passar(10)
    expect(posicao()).toBeCloseTo(3)
  })

  it('troca as plantas uma vez por posição e só anuncia depois de soltar', () => {
    abrir()
    ponteiro('Down', 1)
    ponteiro('Move', 1.58)
    expect(planta()).toBe('Jiboia')
    ponteiro('Move', 1.7)
    expect(planta()).toBe('Lavanda')
    expect(controle()).toHaveValue('2')
    expect(controle()).toHaveAttribute('aria-valuetext', 'Sol de manhã')
    ponteiro('Move', 1.45)
    expect(planta()).toBe('Lavanda')
    expect(anuncio()).toBe('')
    ponteiro('Move', 1.8)
    ponteiro('Up', 1.8)
    expect(anuncio()).toBe('Lavanda')
    passar(100)
    expect(posicao()).toBeGreaterThan(1.8)
    expect(posicao()).toBeLessThan(2)
    passar(200)
    expect(posicao()).toBe(2)
    expect(quadros.size).toBe(0)
  })

  it('tocar na linha desliza em 350 ms, e agarrar no meio para na hora', () => {
    abrir()
    ponteiro('Down', 3)
    ponteiro('Up', 3)
    passar(170)
    const noMeio = posicao()
    expect(noMeio).toBeGreaterThan(2)
    expect(noMeio).toBeLessThan(3)
    ponteiro('Down', noMeio)
    passar(100)
    expect(posicao()).toBeCloseTo(noMeio)
    ponteiro('Up', noMeio)
    passar(360)
    expect(posicao()).toBe(3)

    ponteiro('Down', 0)
    ponteiro('Up', 0)
    passar(360)
    expect(posicao()).toBe(0)
    expect(planta()).toBe('Zamioculca')
  })

  it('pointercancel, captura perdida e aba escondida não deixam a bola presa', () => {
    abrir()
    // O dedo tocou na linha só para rolar a página.
    ponteiro('Down', 3, { pointerType: 'touch' })
    ponteiro('Move', 2.97, { pointerType: 'touch' })
    ponteiro('Cancel', 3, { pointerType: 'touch' })
    passar(400)
    expect([posicao(), planta(), anuncio()]).toEqual([1, 'Jiboia', ''])

    ponteiro('Down', 1)
    ponteiro('Move', 2.2)
    fireEvent(caixa(), new PointerEvent('lostpointercapture', { pointerId: 1 }))
    passar(400)
    expect(posicao()).toBe(2)
    ponteiro('Move', 0)
    passar(20)
    expect(posicao()).toBe(2)

    ponteiro('Down', 2)
    ponteiro('Move', 2.8)
    const escondida = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    fireEvent(document, new Event('visibilitychange'))
    expect(posicao()).toBe(3)
    expect(caixa()).not.toHaveAttribute('data-agarrada')
    escondida.mockReturnValue(false)
    fireEvent(document, new Event('visibilitychange'))

    // Solto fora da janela, sem aviso: o próximo movimento chega sem botão.
    ponteiro('Down', 3)
    ponteiro('Move', 0.1)
    ponteiro('Move', 0.2, { buttons: 0 })
    expect(caixa()).not.toHaveAttribute('data-agarrada')
    passar(400)
    expect(posicao()).toBe(0)
  })

  it('ignora o segundo dedo', () => {
    abrir()
    ponteiro('Down', 1)
    ponteiro('Move', 1.4)
    ponteiro('Down', 3, { pointerId: 2 })
    ponteiro('Move', 3, { pointerId: 2 })
    ponteiro('Up', 3, { pointerId: 2 })
    passar(20)
    expect(posicao()).toBeCloseTo(1.4)
    expect(caixa()).toHaveAttribute('data-agarrada')
  })

  it('pelo teclado, pula o que não tem planta e desliza igual', () => {
    abrir([PLANTAS[0], PLANTAS[1], PLANTAS[3]] as [string, Luz][])
    fireEvent.change(controle(), { target: { value: '2' } })
    expect(controle()).toHaveValue('3')
    expect(controle()).toHaveAttribute('aria-valuetext', 'Sol o dia todo')
    expect(anuncio()).toBe('Cacto')
    passar(100)
    expect(posicao()).toBeLessThan(3)
    passar(260)
    expect(posicao()).toBe(3)
    // Só um elemento recebe foco no controle.
    expect(caixa().querySelectorAll('input, button, a, [tabindex]')).toHaveLength(1)
  })

  it('troca a cor do texto uma vez, em 1,6', () => {
    abrir()
    const secao = document.getElementById('luz')
    ponteiro('Down', 1)
    ponteiro('Move', 1.59)
    passar(10)
    expect(secao).not.toHaveAttribute('data-clara')
    ponteiro('Move', 1.61)
    passar(10)
    expect(secao).toHaveAttribute('data-clara')
  })

  it('sem movimento, acompanha a mão e vai direto ao soltar', async () => {
    const { escolherMovimento } = await import('../../vivo/modoLeve')
    act(() => escolherMovimento('parado'))
    abrir()
    ponteiro('Down', 1)
    ponteiro('Move', 1.8)
    expect(posicao()).toBeCloseTo(1.8)
    ponteiro('Up', 1.8)
    expect(posicao()).toBe(2)
    ponteiro('Down', 0)
    expect(posicao()).toBe(0)
    ponteiro('Up', 0)
    expect(quadros.size).toBe(0)

    // Parar no meio do deslize não larga a bola entre duas posições.
    act(() => escolherMovimento('ligado'))
    ponteiro('Down', 3)
    ponteiro('Up', 3)
    passar(50)
    expect(posicao()).toBeLessThan(3)
    act(() => escolherMovimento('parado'))
    expect(posicao()).toBe(3)
    act(() => escolherMovimento('ligado'))
  })
})
