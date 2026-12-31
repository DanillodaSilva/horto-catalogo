import { aoMudarMovimento, movimentoAgora } from '../../vivo/modoLeve'
import { registrar } from '../../vivo/ritmo'
import {
  desenhar,
  duracaoAoSoltar,
  estaNaBola,
  FIM,
  lugarComFolga,
  pontoDaPosicao,
  posicaoNoPonto,
  quantoFalta,
  TOQUE_MS,
} from './luzes'
import { maisPerto } from './posicoes'

export interface Bola {
  /** A cada desenho da seção: as posições com planta podem mudar com o catálogo. */
  acertar(lugares: readonly number[], lugar: number): void
  /** Pelo teclado. */
  levar(lugar: number): void
  parar(): void
}

interface Avisos {
  /** Trocar o texto e as plantas. */
  aoTrocar(lugar: number): void
  /** Ninguém mais segura a bola: hora de anunciar. */
  aoPousar(lugar: number): void
}

/** O dedo que só rola a página também treme um pouco para os lados. */
const TREMOR = 6

/**
 * A bola do controle de luz. `posicao` é contínua e vai direto para os elementos, sem passar pelo
 * React; só `lugar` sai daqui, quando muda.
 */
export function criarBola(secao: HTMLElement, { aoTrocar, aoPousar }: Avisos): Bola {
  const peca = (nome: string) => secao.querySelector<HTMLElement>(`[data-luz='${nome}']`)
  const controle = secao.querySelector<HTMLElement>('.luz-controle')
  const entrada = controle?.querySelector('input')
  const janela = secao.ownerDocument.defaultView
  const fundos = [...secao.querySelectorAll<HTMLElement>('.luz-fundos span')]
  const trilhos = [...secao.querySelectorAll<HTMLElement>('.luz-trilho')]
  const [lua, sol, amarelo, raios, frio, quente] = (
    ['lua', 'sol', 'amarelo', 'raios', 'frio', 'quente'] as const
  ).map(peca)

  let lugares: readonly number[] = []
  let lugar = -1
  let anunciado = -1
  let posicao = 0
  /** Onde a bola quer estar. A distância até lá diminui com o tempo do deslize. */
  let destino = 0
  let distancia = 0
  let tempo = 0
  let duracao = 0
  let dedo: number | null = null
  /** Quem agarra fora do centro continua agarrando ali. */
  let desvio = 0
  let ultimoX = 0
  let comecoX = 0
  /** Já é arrasto, e não o começo de uma rolagem: as plantas podem trocar. */
  let valendo = false
  let medida = { esquerda: 0, largura: 0 }

  function pintar() {
    const agora = desenhar(posicao)
    const mudar = (elemento: HTMLElement | null | undefined, opacidade: number, transform?: string) => {
      if (!elemento) return
      elemento.style.opacity = String(opacidade)
      if (transform) elemento.style.transform = transform
    }
    // A porcentagem é do próprio trilho, que tem o tamanho do caminho: girar o celular não o tira do lugar.
    for (const trilho of trilhos) trilho.style.transform = `translateX(${(posicao / FIM) * 100}%)`
    fundos.forEach((fundo, indice) => mudar(fundo, agora.fundos[indice] ?? 0))
    mudar(lua, agora.lua, `translateY(${-agora.subidaDaLua}%)`)
    mudar(sol, agora.sol, `translateY(${agora.desvioDoSol}%)`)
    mudar(amarelo, agora.amarelo)
    mudar(raios, agora.raios, `scale(${agora.escalaDosRaios}) rotate(${agora.giroDosRaios}deg)`)
    mudar(frio, agora.frio)
    mudar(quente, agora.quente, `scale(${agora.escalaDoQuente})`)
    secao.toggleAttribute('data-clara', agora.textoEscuro)
  }

  const ritmo = registrar((dt) => {
    tempo += dt
    const falta = quantoFalta(tempo, duracao)
    posicao = destino + distancia * falta
    pintar()
    return falta > 0
  })

  /** Deslizando ou direto. O dedo pode mudar o destino no meio, sem salto nem tempo a mais. */
  function mover(para: number, novaDuracao?: number) {
    destino = para
    if (novaDuracao === undefined) {
      const falta = quantoFalta(tempo, duracao)
      distancia = falta > 0 ? (posicao - para) / falta : 0
    } else {
      tempo = 0
      duracao = novaDuracao
      distancia = posicao - para
    }
    if (movimentoAgora() !== 'parado') return ritmo.acordar()
    // Sem movimento a bola responde à mão, mas nada anda sozinho.
    chegar()
  }

  function chegar() {
    ritmo.parar()
    posicao = destino
    distancia = 0
    duracao = 0
    pintar()
  }

  function trocar(novo: number) {
    if (novo === lugar) return
    lugar = novo
    aoTrocar(novo)
  }

  function pousar() {
    if (anunciado === lugar) return
    anunciado = lugar
    aoPousar(lugar)
  }

  function medir() {
    if (!controle) return
    const { left, width } = controle.getBoundingClientRect()
    medida = { esquerda: left, largura: width }
  }

  const noDedo = () => posicaoNoPonto(ultimoX + desvio - medida.esquerda, medida.largura)

  function agarrar(evento: PointerEvent) {
    if (!controle || dedo !== null || evento.button !== 0 || lugares.length < 2) return
    medir()
    dedo = evento.pointerId
    ultimoX = comecoX = evento.clientX
    // Com o dedo, pode ser só a página rolando: as plantas esperam ele andar para o lado ou sair.
    valendo = evento.pointerType !== 'touch'
    controle.setPointerCapture(dedo)
    controle.dataset.agarrada = ''
    // O foco segue o toque, como em todo controle: as setas continuam daqui. O anel, só com elas.
    controle.dataset.pelaMao = ''
    entrada?.focus({ preventScroll: true })
    evento.preventDefault()
    const daBola = medida.esquerda + pontoDaPosicao(posicao, medida.largura) - ultimoX
    if (estaNaBola(daBola)) {
      desvio = daBola
      destino = posicao
      duracao = 0
      return ritmo.parar()
    }
    desvio = 0
    mover(noDedo(), TOQUE_MS)
    if (valendo) trocar(lugarComFolga(lugares, lugar, destino))
  }

  function arrastar(evento: PointerEvent) {
    if (evento.pointerId !== dedo) return
    // O botão foi solto onde o navegador não avisa.
    if (evento.pointerType === 'mouse' && evento.buttons === 0) return soltar()
    ultimoX = evento.clientX
    mover(noDedo())
    valendo ||= Math.abs(ultimoX - comecoX) > TREMOR
    if (valendo) trocar(lugarComFolga(lugares, lugar, destino))
  }

  /** `cancelado`: a página rolou ou o sistema tomou o toque. A bola volta para onde as plantas estão. */
  function soltar(cancelado = false) {
    if (dedo === null) return
    const id = dedo
    dedo = null
    if (controle) {
      delete controle.dataset.agarrada
      if (controle.hasPointerCapture(id)) controle.releasePointerCapture(id)
    }
    // O último movimento pode ainda esperar o quadro dele.
    if (quantoFalta(tempo, duracao) === 0) posicao = destino
    const novo = cancelado ? lugar : maisPerto(lugares, destino)
    const falta = duracao - tempo
    const nova = duracaoAoSoltar(posicao - novo)
    // Toque rápido na linha: chega no tempo que já estava correndo.
    mover(novo, falta >= nova ? undefined : nova)
    trocar(novo)
    pousar()
  }

  const aoLargarAMao = () => delete controle?.dataset.pelaMao
  const aoSoltar = (evento: PointerEvent) => evento.pointerId === dedo && soltar()
  const aoPerder = (evento: PointerEvent) => evento.pointerId === dedo && soltar(true)
  const aoEsconder = () => {
    if (!secao.ownerDocument.hidden) return
    soltar(true)
    chegar()
  }
  const aoGirar = () => dedo !== null && medir()

  controle?.addEventListener('pointerdown', agarrar)
  controle?.addEventListener('pointermove', arrastar)
  controle?.addEventListener('pointerup', aoSoltar)
  controle?.addEventListener('pointercancel', aoPerder)
  controle?.addEventListener('lostpointercapture', aoPerder)
  entrada?.addEventListener('keydown', aoLargarAMao)
  entrada?.addEventListener('blur', aoLargarAMao)
  janela?.addEventListener('resize', aoGirar)
  secao.ownerDocument.addEventListener('visibilitychange', aoEsconder)
  // O laço para com "Parar animações": o que faltava do deslize acaba já.
  const esquecer = aoMudarMovimento(() => {
    if (movimentoAgora() === 'parado' && distancia !== 0) chegar()
  })

  return {
    acertar(novos, atual) {
      lugares = novos
      if (atual === lugar) return
      lugar = anunciado = atual
      destino = atual
      chegar()
    },
    levar(novo) {
      if (dedo !== null || novo === lugar) return
      mover(novo, TOQUE_MS)
      trocar(novo)
      pousar()
    },
    parar() {
      ritmo.parar()
      esquecer()
      controle?.removeEventListener('pointerdown', agarrar)
      controle?.removeEventListener('pointermove', arrastar)
      controle?.removeEventListener('pointerup', aoSoltar)
      controle?.removeEventListener('pointercancel', aoPerder)
      controle?.removeEventListener('lostpointercapture', aoPerder)
      entrada?.removeEventListener('keydown', aoLargarAMao)
      entrada?.removeEventListener('blur', aoLargarAMao)
      janela?.removeEventListener('resize', aoGirar)
      secao.ownerDocument.removeEventListener('visibilitychange', aoEsconder)
    },
  }
}
