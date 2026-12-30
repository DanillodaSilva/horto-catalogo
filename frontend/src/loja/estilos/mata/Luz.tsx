import { type CSSProperties, useId, useLayoutEffect, useRef, useState } from 'react'
import { formatarPreco } from '../../../util/preco'
import { FotoDaLoja } from '../../comum/FotoDaLoja'
import { maisNovos } from '../../comum/secoes'
import { useLoja } from '../../comum/useLoja'
import { andar, INICIAL, LUZES, maisPerto, posicoesDaLoja } from './posicoes'

/** O controle de luz muda o fundo e as plantas. Sem luz marcada, as 3 mais novas. */
export function Luz() {
  const { loja, abrirProduto } = useLoja()
  const [pedido, setPedido] = useState(INICIAL)
  const titulo = useId()
  const fila = useRef<HTMLUListElement>(null)
  const posicoes = posicoesDaLoja(loja.produtos)
  const comControle = posicoes.length > 0
  const lugares = posicoes.map(({ lugar }) => lugar)
  const lugar = comControle ? maisPerto(lugares, pedido) : INICIAL
  const plantas = comControle
    ? (posicoes.find((posicao) => posicao.lugar === lugar)?.plantas ?? [])
    : maisNovos(loja.produtos, 3)
  const rotulo = LUZES[lugar]?.rotulo

  useLayoutEffect(() => {
    if (fila.current) fila.current.scrollLeft = 0
  }, [lugar])

  if (!plantas.length) return null
  return (
    <section
      id="luz"
      className="luz"
      data-clara={lugar > 1 || undefined}
      style={{ '--lugar': lugar } as CSSProperties}
    >
      {/* Um por cima do outro: subir mostra o de cima, descer o esconde. */}
      <div className="luz-fundos" aria-hidden="true">
        {LUZES.map(({ valor }, indice) => (
          <span key={valor} data-aceso={indice <= lugar || undefined} />
        ))}
      </div>
      <div className="luz-topo">
        <h2 id={titulo}>
          {comControle ? 'Quanta luz tem o seu cantinho?' : 'Chegaram agora'}
        </h2>
        {comControle && (
          <div>
            <p className="luz-rotulo" aria-hidden="true">
              {rotulo}
            </p>
            <div className="luz-controle">
              <span className="luz-brilho" aria-hidden="true" />
              <input
                type="range"
                min={0}
                max={LUZES.length - 1}
                step={1}
                value={lugar}
                aria-labelledby={titulo}
                aria-valuetext={rotulo}
                onChange={(evento) => setPedido(andar(lugares, lugar, Number(evento.target.value)))}
              />
            </div>
            <div className="luz-pontas" aria-hidden="true">
              <span>Escuro</span>
              <span>Sol o dia todo</span>
            </div>
          </div>
        )}
      </div>
      <ul ref={fila} className="luz-plantas" aria-live="polite">
        {plantas.map(({ id, nome, fotoId, precoCentavos }, indice) => (
          <li key={`${lugar}-${id}`} style={{ '--atraso': `${indice * 80}ms` } as CSSProperties}>
            <button type="button" onClick={() => abrirProduto(id)}>
              <span className="luz-cortina">
                <span className="luz-planta">
                  <FotoDaLoja id={fotoId} sizes="(max-width: 860px) 60vw, 400px" />
                  <span className="luz-texto">
                    <strong>{nome}</strong>
                    {formatarPreco(precoCentavos)}
                  </span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
