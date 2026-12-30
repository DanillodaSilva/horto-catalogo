import { type CSSProperties, useId, useLayoutEffect, useRef, useState } from 'react'
import { formatarPreco } from '../../../util/preco'
import { juntar } from '../../../util/texto'
import { FotoDaLoja } from '../../comum/FotoDaLoja'
import { maisNovos } from '../../comum/secoes'
import { useLoja } from '../../comum/useLoja'
import { type Bola, criarBola } from './bola'
import { andar, INICIAL, LUZES, maisPerto, posicoesDaLoja } from './posicoes'

/** Raio 23, no meio. A sombra de lua crescente é uma camada do CSS. */
const CRATERAS = [
  [16.5, 16, 4.2],
  [26, 26.5, 5.2],
  [14.5, 28.5, 2.6],
  [27.5, 13.5, 2.2],
] as const
const RAIOS = Array.from({ length: 12 }, (_, indice) => indice * 30)

/** Só o desenho: quem o move é bola.ts, pelos `data-luz`. */
function DesenhoDaBola() {
  return (
    <>
      <span className="luz-trilho" aria-hidden="true">
        <span className="luz-brilho frio" data-luz="frio" />
        <span className="luz-brilho quente" data-luz="quente" />
      </span>
      <span className="luz-linha" aria-hidden="true" />
      <span className="luz-trilho" aria-hidden="true">
        <svg className="luz-raios" data-luz="raios" viewBox="-40 -40 80 80">
          {RAIOS.map((giro) => (
            <path key={giro} d="M0 -30V-37" transform={`rotate(${giro})`} />
          ))}
        </svg>
        <span className="luz-bola">
          <span className="luz-lua" data-luz="lua">
            <svg viewBox="0 0 46 46">
              {CRATERAS.map(([x, y, raio]) => (
                <circle key={x} cx={x} cy={y} r={raio} />
              ))}
            </svg>
          </span>
          <span className="luz-sol" data-luz="sol">
            <span data-luz="amarelo" />
          </span>
        </span>
      </span>
    </>
  )
}

/** O controle de luz muda o fundo e as plantas. Sem luz marcada, as 3 mais novas. */
export function Luz() {
  const { loja, abrirProduto } = useLoja()
  const [pedido, setPedido] = useState(INICIAL)
  /** De onde são as plantas já anunciadas ao leitor de tela. Nulo: ninguém mexeu ainda. */
  const [anunciado, setAnunciado] = useState<number | null>(null)
  const titulo = useId()
  const secao = useRef<HTMLElement>(null)
  const bola = useRef<Bola>(null)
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

  const temSecao = plantas.length > 0
  useLayoutEffect(() => {
    if (!secao.current) return
    const nova = criarBola(secao.current, { aoTrocar: setPedido, aoPousar: setAnunciado })
    bola.current = nova
    return () => {
      nova.parar()
      bola.current = null
    }
  }, [temSecao, comControle])
  useLayoutEffect(() => bola.current?.acertar(lugares, lugar))

  if (!temSecao) return null
  const anunciadas = posicoes.find((posicao) => posicao.lugar === anunciado)?.plantas ?? []
  return (
    <section ref={secao} id="luz" className="luz">
      {/* Um por cima do outro: subir mostra o de cima, descer o esconde. */}
      <div className="luz-fundos" aria-hidden="true">
        {LUZES.map(({ valor }) => (
          <span key={valor} />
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
              <DesenhoDaBola />
              <input
                type="range"
                min={0}
                max={LUZES.length - 1}
                step={1}
                value={lugar}
                aria-labelledby={titulo}
                aria-valuetext={rotulo}
                onChange={(evento) => bola.current?.levar(andar(lugares, lugar, Number(evento.target.value)))}
              />
            </div>
            <div className="luz-pontas" aria-hidden="true">
              <span>Escuro</span>
              <span>Sol o dia todo</span>
            </div>
          </div>
        )}
      </div>
      {/* Só depois de soltar: durante o arrasto, as plantas trocam sem interromper o leitor. */}
      <p className="so-leitor" aria-live="polite">
        {juntar(anunciadas.map(({ nome }) => nome))}
      </p>
      <ul ref={fila} className="luz-plantas">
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
