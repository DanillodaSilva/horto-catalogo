import { anima, type Voo } from '../../vivo/vooAteSacola'

const PETALA = 'M0 0C-9 -7 -8 -22 0 -28C8 -22 9 -7 0 0'

/** Um fio desenha o caminho da foto até a sacola, e uma flor abre no fim. */
export const vooDoFio: Voo = async ({ origem, destino, camada, sinal }) => {
  const deX = origem.x + origem.width / 2
  const deY = origem.y + origem.height / 2
  const paraX = destino.x + destino.width / 2
  const paraY = destino.y + destino.height / 2
  const petalas = Array.from(
    { length: 6 },
    (_, indice) => `<path d="${PETALA}" transform="rotate(${indice * 60})"/>`,
  ).join('')
  camada.innerHTML =
    `<svg class="traco-voo"><path pathLength="1" stroke-dasharray="1 1.2" stroke-dashoffset="1.1" d="M${deX} ${deY}` +
    `C${deX + 130} ${deY - 190} ${deX - 150} ${deY - 90} ${(deX + paraX) / 2} ${(deY + paraY) / 2}` +
    `S${paraX} ${paraY + 130} ${paraX} ${paraY + 14}"/></svg>` +
    `<svg class="traco-voo-flor" viewBox="-30 -30 60 60" style="left:${paraX}px;top:${paraY}px">${petalas}</svg>`
  const fio = camada.querySelector('.traco-voo path')
  const flor = camada.querySelector('.traco-voo-flor')
  if (!fio || !flor) return
  await Promise.all([
    anima(
      fio,
      [{ strokeDashoffset: 1.1 }, { strokeDashoffset: 0, offset: 0.62 }, { strokeDashoffset: -1.1 }],
      { duration: 1150, easing: 'ease-in-out', fill: 'forwards' },
      sinal,
    ),
    anima(
      flor,
      [
        { transform: 'scale(0) rotate(-90deg)', opacity: 1 },
        { transform: 'scale(1.7)', opacity: 1 },
        { transform: 'scale(2) rotate(20deg)', opacity: 0 },
      ],
      { duration: 800, delay: 620, fill: 'both', easing: 'ease-out' },
      sinal,
    ),
  ])
}
