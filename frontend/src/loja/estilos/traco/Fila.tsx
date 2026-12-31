import { ArrowLeft, ArrowRight, type LucideIcon } from 'lucide-react'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import type { ProdutoPublico } from '../../../api/tipos'
import { formatarPreco } from '../../../util/preco'
import { FotoDaLoja } from '../../comum/FotoDaLoja'
import { useLoja } from '../../comum/useLoja'
import { useMovimento } from '../../vivo/modoLeve'
import { pendurar } from './balanco'

const ALTURAS = [430, 360, 300, 410, 330, 440, 350, 400]
const PASSO = 380

/** Flores penduradas em um fio. A rolagem é a do navegador; o balanço é só enfeite. */
export function Fila({ produtos }: { produtos: readonly ProdutoPublico[] }) {
  const { abrirProduto } = useLoja()
  const movimento = useMovimento()
  const trilho = useRef<HTMLDivElement>(null)
  const fio = useRef<HTMLSpanElement>(null)
  const lista = useRef<HTMLUListElement>(null)
  const [pontas, setPontas] = useState('comeco')
  const quantos = produtos.length

  useEffect(() => {
    if (!trilho.current || !fio.current || !lista.current) return
    return pendurar({
      trilho: trilho.current,
      fio: fio.current,
      pecas: [...lista.current.children] as HTMLElement[],
      movimento,
      aoMudarDePonta: setPontas,
    })
  }, [movimento, quantos])

  function andar(lado: 1 | -1) {
    trilho.current?.scrollBy({
      left: lado * PASSO,
      behavior: movimento === 'parado' ? 'auto' : 'smooth',
    })
  }

  const seta = (rotulo: string, Desenho: LucideIcon, lado: 1 | -1, naPonta: boolean) => (
    // aria-disabled, e não disabled: na última flor o foco continua na seta.
    <button
      type="button"
      aria-label={rotulo}
      aria-disabled={naPonta || undefined}
      onClick={() => !naPonta && andar(lado)}
    >
      {/* Em desenho: a letra não tem setas, e procurar outra que tenha prendia a página. */}
      <Desenho size={22} strokeWidth={1.5} aria-hidden="true" />
    </button>
  )

  return (
    <section id="fila" className="traco-fila">
      <div className="traco-fila-topo">
        <h2>Penduradas para você</h2>
        {quantos > 3 && (
          <div className="traco-setas">
            {seta('Anterior', ArrowLeft, -1, /comeco|tudo/.test(pontas))}
            {seta('Próxima', ArrowRight, 1, /fim|tudo/.test(pontas))}
          </div>
        )}
      </div>
      <div ref={trilho} className="traco-trilho" role="region" aria-label="Fila de flores">
        <div className="traco-varal" data-poucas={quantos < 4 || undefined}>
          <span ref={fio} className="traco-fio" aria-hidden="true" />
          <ul ref={lista}>
            {produtos.map(({ id, nome, fotoId, precoCentavos }, indice) => (
              <li key={id} style={{ '--altura': `${ALTURAS[indice % 8]}px` } as CSSProperties}>
                <button type="button" onClick={() => abrirProduto(id)}>
                  <span className="traco-haste">
                    <FotoDaLoja id={fotoId} sizes="(max-width: 460px) 60vw, 330px" />
                  </span>
                  <strong>{nome}</strong>
                  <span>{formatarPreco(precoCentavos)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
