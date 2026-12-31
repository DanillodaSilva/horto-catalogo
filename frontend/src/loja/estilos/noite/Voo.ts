import { anima, type Voo } from '../../vivo/vooAteSacola'

const VAGALUMES = 7
const PONTOS = 14

/** A foto clareia uma vez e solta vaga-lumes, que ondulam até a sacola. */
export const vooDosVagalumes: Voo = async ({ origem, destino, camada, sinal }) => {
  const documento = camada.ownerDocument
  const paraX = destino.x + destino.width / 2
  const paraY = destino.y + destino.height / 2

  const clarao = documento.createElement('i')
  clarao.className = 'noite-clarao'
  clarao.style.cssText = `left:${origem.x}px;top:${origem.y}px;width:${origem.width}px;height:${origem.height}px`
  const vagalumes = Array.from({ length: VAGALUMES }, () => {
    const vagalume = documento.createElement('i')
    vagalume.className = 'noite-vagalume'
    return vagalume
  })
  camada.append(clarao, ...vagalumes)

  await Promise.all([
    anima(clarao, [{ opacity: 0 }, { opacity: 0.6 }, { opacity: 0 }], { duration: 600 }, sinal),
    ...vagalumes.map((vagalume, indice) => {
      const deX = origem.x + origem.width * Math.random()
      const deY = origem.y + origem.height * (0.2 + Math.random() * 0.6)
      const quadros = Array.from({ length: PONTOS + 1 }, (_, ponto) => {
        const parte = ponto / PONTOS
        const altura = Math.sin(parte * Math.PI)
        const x = deX + (paraX - deX) * parte + Math.sin(parte * 9 + indice * 2) * 70 * altura
        const y = deY + (paraY - deY) * parte + Math.cos(parte * 8 + indice * 2) * 55 * altura
        return {
          transform: `translate(${x}px, ${y}px) scale(${0.6 + altura * 0.6})`,
          opacity: ponto ? 1 : 0,
        }
      })
      return anima(
        vagalume,
        quadros,
        { duration: 1100, delay: indice * 70, easing: 'ease-in-out' },
        sinal,
      )
    }),
  ])
}
