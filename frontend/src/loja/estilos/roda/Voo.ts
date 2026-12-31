import { anima, copiaDaFoto, type Voo } from '../../vivo/vooAteSacola'

const TAMANHO = 150

/** A flor cai no chão da tela, quica e entra na sacola, que amassa. */
export const vooQueQuica: Voo = async (props) => {
  const { origem, destino, camada, sinal } = props
  const altura = camada.clientHeight
  const lado = Math.min(TAMANHO, origem.width)
  const deX = origem.x + (origem.width - lado) / 2
  const deY = Math.min(altura - lado, Math.max(0, origem.y + (origem.height - lado) / 2))
  const paraX = destino.x + (destino.width - lado) / 2
  const paraY = destino.y + (destino.height - lado) / 2
  const chao = altura - lado - 6

  const flor = copiaDaFoto(props)
  flor.classList.add('roda-flor')
  flor.style.cssText = `left:0;top:0;width:${lado}px;height:${lado}px`

  const em = (parte: number, y: number, sx: number, sy: number, offset: number, easing?: string) => ({
    transform: `translate(${deX + (paraX - deX) * parte}px, ${y}px) rotate(${parte * 540}deg) scale(${sx}, ${sy})`,
    offset,
    ...(easing && { easing }),
  })
  await anima(
    flor,
    [
      em(0, deY, 1, 1, 0, 'cubic-bezier(.5,0,.9,.5)'),
      em(0.25, chao, 0.9, 0.9, 0.26),
      em(0.27, chao + 8, 1.15, 0.6, 0.31, 'cubic-bezier(.1,.6,.4,1)'),
      em(0.55, Math.max(20, paraY + 90), 0.7, 0.75, 0.6, 'cubic-bezier(.5,0,.8,.6)'),
      em(0.85, Math.max(0, paraY - 10), 0.45, 0.45, 0.82, 'ease-in'),
      em(1, paraY, 0.16, 0.16, 1),
    ],
    { duration: 1150, fill: 'both' },
    sinal,
  )
  // Em `scale`, para somar com o pulo comum da sacola, que é em `transform`.
  camada.ownerDocument
    .querySelector('[data-sacola]')
    ?.animate(
      [{ scale: '1 1' }, { scale: '1.15 .62' }, { scale: '.85 1.2' }, { scale: '1 1' }],
      { duration: 480 },
    )
}
