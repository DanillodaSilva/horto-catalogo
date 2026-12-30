import { useLayoutEffect, useRef, useState } from 'react'
import { movimentoAgora } from '../../vivo/modoLeve'

export interface CorTocada {
  cor: string
  /** Centro do botão, na janela. */
  x: number
  y: number
}

/** O fundo da primeira tela. A cor nova cresce do botão tocado; no fim, ela vira a base. */
export function FundoVivo({ inicial, tocada }: { inicial: string; tocada: CorTocada | null }) {
  const [base, setBase] = useState<string | null>(null)
  const circulo = useRef<HTMLSpanElement>(null)
  const fundo = base ?? inicial
  const nova = tocada && tocada.cor !== fundo ? tocada : null

  useLayoutEffect(() => {
    const elemento = circulo.current
    const area = elemento?.parentElement?.getBoundingClientRect()
    if (!nova || !elemento || !area) return
    const acabou = () => setBase(nova.cor)
    if (movimentoAgora() !== 'cheio' || !elemento.animate) return acabou()
    const x = nova.x - area.x
    const y = nova.y - area.y
    // Até o canto mais longe.
    const raio = Math.hypot(Math.max(x, area.width - x), Math.max(y, area.height - y))
    elemento.style.cssText = `background:${nova.cor};width:${2 * raio}px;height:${2 * raio}px;left:${x - raio}px;top:${y - raio}px`
    const animacao = elemento.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
      duration: 700,
      easing: 'cubic-bezier(.2,.8,.2,1)',
    })
    let vale = true
    const fim = () => {
      if (vale) acabou()
    }
    animacao.finished.then(fim, fim)
    return () => {
      vale = false
      animacao.cancel()
    }
  }, [nova])

  return (
    <div className="fundo-vivo" aria-hidden="true" style={{ background: fundo }}>
      {nova && <span ref={circulo} key={nova.cor} />}
    </div>
  )
}
