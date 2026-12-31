import { act, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DefinicaoDoEstilo } from '../comum/contrato'

type Quadro = (agora: number) => void
let quadros: Map<number, Quadro>
let agora: number
let reduzido: boolean
let aoMudarOAparelho: (() => void)[]

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  quadros = new Map()
  agora = 0
  reduzido = false
  let ultimo = 0
  vi.spyOn(performance, 'now').mockImplementation(() => agora)
  vi.stubGlobal('requestAnimationFrame', (quadro: Quadro) => {
    quadros.set(++ultimo, quadro)
    return ultimo
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => quadros.delete(id))
  aoMudarOAparelho = []
  vi.stubGlobal('matchMedia', (consulta: string) => ({
    get matches() {
      return consulta.includes('reduced-motion') && reduzido
    },
    addEventListener: (_: string, ouvinte: () => void) => aoMudarOAparelho.push(ouvinte),
  }))
  vi.resetModules()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

function passar(vezes: number, dt = 16) {
  for (let i = 0; i < vezes; i++) {
    agora += dt
    const atuais = [...quadros.values()]
    quadros.clear()
    atuais.forEach((quadro) => quadro(agora))
  }
}

describe('ritmo', () => {
  it('um quadro só para todos, que dorme quando ninguém se move', async () => {
    const { registrar } = await import('./ritmo')
    const a = vi.fn<(dt: number) => boolean>(() => true)
    const b = vi.fn(() => false)
    const passoA = registrar(a)
    const passoB = registrar(b)
    expect(quadros.size).toBe(0)
    passoA.acordar()
    passoB.acordar()
    expect(quadros.size).toBe(1)
    passar(3)
    expect(a).toHaveBeenCalledTimes(3)
    expect(b).toHaveBeenCalledTimes(1)
    expect(quadros.size).toBe(1)
    passoA.parar()
    expect(quadros.size).toBe(0)
  })

  it('limita o salto de tempo a 50 ms', async () => {
    const { registrar } = await import('./ritmo')
    const passo = vi.fn<(dt: number) => boolean>(() => true)
    const registrado = registrar(passo)
    registrado.acordar()
    passar(1, 900)
    expect(passo.mock.calls[0]?.[0]).toBe(50)
    registrado.parar()
  })

  it('para com a aba escondida e volta com ela', async () => {
    const { registrar } = await import('./ritmo')
    const passo = registrar(() => true)
    passo.acordar()
    const escondida = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    fireEvent(document, new Event('visibilitychange'))
    expect(quadros.size).toBe(0)
    escondida.mockReturnValue(false)
    fireEvent(document, new Event('visibilitychange'))
    expect(quadros.size).toBe(1)
    passo.parar()
  })

  it('"Parar animações" para o laço e religa', async () => {
    const { registrar } = await import('./ritmo')
    const { escolherMovimento, movimentoAgora } = await import('./modoLeve')
    registrar(() => true).acordar()
    escolherMovimento('parado')
    expect(movimentoAgora()).toBe('parado')
    expect(quadros.size).toBe(0)
    expect(sessionStorage.getItem('movimento:v1')).toBe('parado')
    escolherMovimento('ligado')
    expect(movimentoAgora()).toBe('cheio')
    expect(quadros.size).toBe(1)
  })
})

describe('modo leve', () => {
  it('liga com duas janelas lentas seguidas e vale até fechar a aba', async () => {
    const { registrar } = await import('./ritmo')
    const { movimentoAgora } = await import('./modoLeve')
    registrar(() => true).acordar()
    passar(26, 40)
    expect(movimentoAgora()).toBe('cheio')
    passar(26, 40)
    expect(movimentoAgora()).toBe('leve')
    vi.resetModules()
    expect((await import('./modoLeve')).movimentoAgora()).toBe('leve')
  })

  it('uma janela lenta entre duas boas não liga', async () => {
    const { registrar } = await import('./ritmo')
    const { movimentoAgora } = await import('./modoLeve')
    registrar(() => true).acordar()
    passar(26, 40)
    passar(70, 16)
    passar(26, 40)
    passar(70, 16)
    expect(movimentoAgora()).toBe('cheio')
  })

  it('liga em aparelho de pouca memória; o pedido de menos movimento vence', async () => {
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator) as object, { deviceMemory: 2 }))
    expect((await import('./modoLeve')).movimentoAgora()).toBe('leve')
    vi.resetModules()
    reduzido = true
    expect((await import('./modoLeve')).movimentoAgora()).toBe('parado')
  })
})

describe('ligar e parar animações', () => {
  const raiz = document.documentElement
  afterEach(() => {
    delete raiz.dataset.movimento
  })
  async function carregar(mudancas: { aparelho?: boolean; botao?: string; fraco?: boolean }) {
    vi.resetModules()
    sessionStorage.clear()
    reduzido = mudancas.aparelho ?? false
    if (mudancas.botao) sessionStorage.setItem('movimento:v1', mudancas.botao)
    if (mudancas.fraco) sessionStorage.setItem('leve:v1', '1')
    const modulo = await import('./modoLeve')
    modulo.marcarMovimento()
    return modulo
  }

  it.each([
    [false, undefined, false, 'cheio'],
    [false, undefined, true, 'leve'],
    [false, 'parado', false, 'parado'],
    [false, 'parado', true, 'parado'],
    [false, 'ligado', false, 'cheio'],
    [false, 'ligado', true, 'leve'],
    [true, undefined, false, 'parado'],
    [true, undefined, true, 'parado'],
    [true, 'parado', false, 'parado'],
    [true, 'parado', true, 'parado'],
    [true, 'ligado', false, 'cheio'],
    [true, 'ligado', true, 'leve'],
    [true, 'qualquer coisa', false, 'parado'],
  ])('aparelho com calma: %s, botão: %s, leve: %s -> %s', async (aparelho, botao, fraco, esperado) => {
    const { movimentoAgora } = await carregar({ aparelho, botao, fraco })
    expect(movimentoAgora()).toBe(esperado)
    expect(raiz.dataset.movimento).toBe(esperado)
  })

  it('segue o aparelho com a aba aberta, até a pessoa tocar no botão', async () => {
    const { escolherMovimento, movimentoAgora } = await carregar({})
    const mudar = (novo: boolean) => {
      reduzido = novo
      aoMudarOAparelho.forEach((ouvinte) => ouvinte())
    }
    mudar(true)
    expect(movimentoAgora()).toBe('parado')
    expect(raiz.dataset.movimento).toBe('parado')
    expect(sessionStorage.getItem('movimento:v1')).toBeNull()
    mudar(false)
    expect(movimentoAgora()).toBe('cheio')
    mudar(true)
    escolherMovimento('ligado')
    expect(raiz.dataset.movimento).toBe('cheio')
    expect(sessionStorage.getItem('movimento:v1')).toBe('ligado')
    mudar(false)
    mudar(true)
    expect(movimentoAgora()).toBe('cheio')
  })

  it('fora do site, não marca a página: o painel e a administração seguem o aparelho', async () => {
    vi.resetModules()
    const { escolherMovimento } = await import('./modoLeve')
    escolherMovimento('parado')
    expect(raiz.dataset.movimento).toBeUndefined()
  })

  it('ligar não repete o que já entrou, só o enfeite do rodapé', async () => {
    const { escolherMovimento } = await carregar({ aparelho: true })
    document.body.innerHTML = '<p class="cartao"></p><footer class="rodape"><i></i></footer><b></b>'
    class Efeito {
      constructor(
        public target: Element | null,
        private fim: number,
      ) {}
      getComputedTiming = () => ({ endTime: this.fim })
    }
    vi.stubGlobal('KeyframeEffect', Efeito)
    const nova = (seletor: string, fim: number) => ({
      effect: new Efeito(document.querySelector(seletor), fim),
      finish: vi.fn(),
      cancel: vi.fn(),
    })
    const [cartao, enfeite, eterna] = [nova('.cartao', 900), nova('i', 700), nova('b', Infinity)]
    Object.assign(document, { getAnimations: () => [cartao, enfeite, eterna] })
    escolherMovimento('ligado')
    expect(cartao.finish).toHaveBeenCalledOnce()
    expect(enfeite.finish).not.toHaveBeenCalled()
    expect(eterna.finish).not.toHaveBeenCalled()
    escolherMovimento('parado')
    expect(eterna.cancel).toHaveBeenCalledOnce()
    Reflect.deleteProperty(document, 'getAnimations')
  })

  it('a loja aberta parada não mostra a abertura ao ligar', async () => {
    const { escolherMovimento } = await carregar({ aparelho: true })
    const { Abertura } = await import('./Abertura')
    render(<Abertura nome="Flor" definicao={{ Desenho: () => <b>desenho</b>, duracaoMs: 1000 }} />)
    act(() => escolherMovimento('ligado'))
    expect(document.querySelector('.abertura')).toBeNull()
    expect(sessionStorage.getItem('abertura:v1')).toBe('1')
  })
})

describe('voo até a sacola', () => {
  interface Falsa {
    finished: Promise<unknown>
    cancel(): void
    terminar(): void
  }
  let animacoes: Falsa[]

  beforeEach(() => {
    animacoes = []
    document.body.innerHTML = '<div class="loja"><i id="de"></i><i id="para"></i></div>'
    Element.prototype.animate = vi.fn(() => {
      let terminar: () => void = () => undefined
      let rejeitar: (motivo: unknown) => void = () => undefined
      const finished = new Promise<unknown>((sim, nao) => {
        terminar = () => sim(undefined)
        rejeitar = nao
      })
      finished.catch(() => undefined)
      const falsa = { finished, terminar, cancel: () => rejeitar(new DOMException('', 'AbortError')) }
      animacoes.push(falsa)
      return falsa as unknown as Animation
    })
  })

  const pecas = () => ({
    origem: document.getElementById('de') as Element,
    destino: document.getElementById('para') as Element,
    foto: 'f',
  })

  it('30 toques: uma camada por vez, e nenhuma no fim', async () => {
    const { vooAteSacola } = await import('./vooAteSacola')
    const aoChegar = vi.fn()
    for (let i = 0; i < 30; i++) {
      vooAteSacola({ ...pecas(), aoChegar })
      await act(async () => {})
      expect(document.querySelectorAll('.camada-do-voo')).toHaveLength(1)
    }
    animacoes.at(-1)?.terminar()
    await act(async () => {})
    expect(document.querySelectorAll('.camada-do-voo, .copia-do-voo')).toHaveLength(0)
    expect(aoChegar).toHaveBeenCalledOnce()
  })

  it('voo de estilo que falha não deixa sobra', async () => {
    const { vooAteSacola } = await import('./vooAteSacola')
    vooAteSacola({ ...pecas(), voo: () => Promise.reject(new Error('quebrou')) })
    await act(async () => {})
    expect(document.querySelector('.camada-do-voo')).toBeNull()
  })

  it('leve só pula a sacola; parado não faz nada', async () => {
    sessionStorage.setItem('leve:v1', '1')
    const leve = await import('./vooAteSacola')
    leve.vooAteSacola(pecas())
    expect(document.querySelector('.camada-do-voo')).toBeNull()
    expect(animacoes).toHaveLength(1)
    ;(await import('./modoLeve')).escolherMovimento('parado')
    leve.vooAteSacola(pecas())
    expect(animacoes).toHaveLength(1)
  })
})

describe('pétalas', () => {
  it.each([
    [1440, 60],
    [390, 24],
  ])('em %i de largura, no máximo %i, e o canvas limpa ao sair', async (largura, limite) => {
    vi.stubGlobal('innerWidth', largura)
    const drawImage = vi.fn()
    const clearRect = vi.fn()
    const degrade = { addColorStop: vi.fn() }
    const contexto = new Proxy({ drawImage, clearRect } as Record<string, unknown>, {
      get: (alvo, nome) =>
        nome in alvo ? alvo[String(nome)] : String(nome).startsWith('create') ? () => degrade : vi.fn(),
      set: () => true,
    })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(contexto as never)
    const { usePetalas } = await import('./usePetalas')
    const cores = ['#ffffff/#ff0000']
    let chuva: ReturnType<typeof usePetalas>['chuva'] = () => undefined
    function Peca() {
      const canvas = useRef<HTMLCanvasElement>(null)
      const petalas = usePetalas(canvas, { cores, forma: 'petala', fundo: false })
      return (
        <>
          <canvas ref={canvas} />
          <button onClick={() => petalas.chuva(100, 100, 26)}>chover</button>
        </>
      )
    }
    const { unmount } = render(<Peca />)
    chuva = () => fireEvent.click(screen.getByText('chover'))
    for (let i = 0; i < 30; i++) chuva(0, 0, 0)
    drawImage.mockClear()
    passar(1)
    expect(drawImage.mock.calls.length).toBe(limite)
    passar(200)
    expect(quadros.size).toBe(0)
    chuva(0, 0, 0)
    expect(quadros.size).toBe(1)
    clearRect.mockClear()
    unmount()
    expect(quadros.size).toBe(0)
    expect(clearRect).toHaveBeenCalled()
  })
})

describe('abertura', () => {
  const definicao: DefinicaoDoEstilo['abertura'] = {
    Desenho: ({ nome }) => <p>{nome} abrindo</p>,
    duracaoMs: 9000,
  }

  it('dura no máximo 2 s, uma vez por aba', async () => {
    vi.useFakeTimers()
    const { Abertura } = await import('./Abertura')
    const { unmount } = render(<Abertura nome="Loja" definicao={definicao} />)
    expect(screen.getByText('Loja abrindo')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(2000))
    expect(screen.queryByText('Loja abrindo')).not.toBeInTheDocument()
    unmount()
    render(<Abertura nome="Loja" definicao={definicao} />)
    expect(screen.queryByText('Loja abrindo')).not.toBeInTheDocument()
  })

  it('um toque a encerra e ainda vale na página', async () => {
    const { Abertura } = await import('./Abertura')
    const aoTocar = vi.fn()
    render(
      <>
        <button onClick={aoTocar}>Comprar</button>
        <Abertura nome="Loja" definicao={definicao} />
      </>,
    )
    const comprar = screen.getByText('Comprar')
    fireEvent.pointerDown(comprar)
    fireEvent.click(comprar)
    expect(aoTocar).toHaveBeenCalledOnce()
    expect(screen.queryByText('Loja abrindo')).not.toBeInTheDocument()
  })

  it('no modo leve vira 300 ms sem desenho; parada, não existe', async () => {
    vi.useFakeTimers()
    sessionStorage.setItem('leve:v1', '1')
    const { Abertura } = await import('./Abertura')
    const { container, unmount } = render(<Abertura nome="Loja" definicao={definicao} />)
    expect(container.querySelector('.abertura')).toBeEmptyDOMElement()
    act(() => vi.advanceTimersByTime(300))
    expect(container.querySelector('.abertura')).toBeNull()
    unmount()
    sessionStorage.clear()
    ;(await import('./modoLeve')).escolherMovimento('parado')
    const parada = render(<Abertura nome="Loja" definicao={definicao} />)
    expect(parada.container).toBeEmptyDOMElement()
  })
})
