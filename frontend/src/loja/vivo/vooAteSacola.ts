import { urlFoto } from '../../api/foto'
import { movimentoAgora } from './modoLeve'

export interface PropsDoVoo {
  origem: DOMRect
  destino: DOMRect
  /** Id da foto do produto: usar com urlFoto(foto, 'pequena'). */
  foto: string | null
  /** Vazia e presa à tela. Tudo que o voo criar vai dentro dela, e some com ela. */
  camada: HTMLElement
  /** Outro toque assumiu: parar logo. */
  sinal: AbortSignal
}
/** Termina quando chega na sacola. Usar anima() para cada peça. */
export type Voo = (props: PropsDoVoo) => Promise<void>

/** Uma animação que termina junto com o sinal. Rejeita se for interrompida. */
export async function anima(
  elemento: Element,
  quadros: Keyframe[],
  opcoes: KeyframeAnimationOptions,
  sinal: AbortSignal,
): Promise<void> {
  if (sinal.aborted) throw new DOMException('interrompida', 'AbortError')
  const animacao = elemento.animate(quadros, opcoes)
  const parar = () => animacao.cancel()
  sinal.addEventListener('abort', parar, { once: true })
  try {
    await animacao.finished
  } finally {
    sinal.removeEventListener('abort', parar)
  }
}

/** Cópia da foto do tamanho da original, já no lugar dela. */
export function copiaDaFoto({ origem, foto, camada }: PropsDoVoo): HTMLElement {
  const documento = camada.ownerDocument
  const copia = documento.createElement(foto ? 'img' : 'span')
  copia.className = 'copia-do-voo'
  if (foto) Object.assign(copia, { src: urlFoto(foto, 'pequena'), alt: '', decoding: 'sync' })
  copia.style.cssText = `width:${origem.width}px;height:${origem.height}px;left:${origem.x}px;top:${origem.y}px`
  camada.append(copia)
  return copia
}

const LARGURA_NO_FIM = 28

const vooPadrao: Voo = async (props) => {
  const { origem, destino, sinal } = props
  const copia = copiaDaFoto(props)
  const paraX = destino.x + destino.width / 2 - LARGURA_NO_FIM / 2 - origem.x
  const paraY = destino.y + 10 - origem.y
  await anima(
    copia,
    [
      { transform: 'none', opacity: 1 },
      {
        transform: `translate(${paraX * 0.55}px, ${paraY * 0.75 - 30}px) scale(.42)`,
        opacity: 1,
        offset: 0.6,
      },
      {
        transform: `translate(${paraX}px, ${paraY}px) scale(${LARGURA_NO_FIM / Math.max(origem.width, 1)})`,
        opacity: 0.5,
      },
    ],
    { duration: 720, easing: 'cubic-bezier(.45,.05,.3,1)' },
    sinal,
  )
}

let atual: AbortController | null = null
let pulo: Animation | null = null

function pular(sacola: Element) {
  pulo?.cancel()
  pulo = sacola.animate?.(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }],
    { duration: 380 },
  )
}

/**
 * Enfeite de quem já pôs na sacola: não devolve nada para esperar. Um voo por vez, e o novo
 * assume o lugar do anterior. A camada sai da página ao terminar ou ser interrompida.
 */
export function vooAteSacola({
  origem,
  destino,
  foto,
  voo = vooPadrao,
  aoChegar,
}: {
  origem: Element
  destino: Element
  foto: string | null
  voo?: Voo
  aoChegar?: () => void
}): void {
  atual?.abort()
  atual = null
  const movimento = movimentoAgora()
  if (movimento === 'parado') return
  if (movimento === 'leve') return pular(destino)

  // Medidas antes de criar qualquer elemento, e na hora: a janela do produto fecha logo depois.
  const props = { origem: origem.getBoundingClientRect(), destino: destino.getBoundingClientRect() }
  const controle = new AbortController()
  atual = controle
  const camada = destino.ownerDocument.createElement('div')
  camada.className = 'camada-do-voo'
  camada.setAttribute('aria-hidden', 'true')
  ;(destino.closest('.loja') ?? destino.ownerDocument.body).append(camada)

  void voo({ ...props, foto, camada, sinal: controle.signal })
    .then(() => {
      if (controle.signal.aborted) return
      pular(destino)
      aoChegar?.()
    })
    .catch(() => undefined)
    .finally(() => {
      camada.remove()
      if (atual === controle) atual = null
    })
}

/** Ao sair da loja. */
export function pararVoo(): void {
  atual?.abort()
  pulo?.cancel()
}
