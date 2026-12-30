import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { BotaoDaLoja, LinkDaSecao } from '../../comum/Botao'
import { Capa, FotoDaLoja } from '../../comum/FotoDaLoja'
import { paraMural } from '../../comum/secoes'
import { useLoja } from '../../comum/useLoja'
import type { LojaDaPagina } from '../../filtro'
import { useMovimento } from '../../vivo/modoLeve'
import { criarLanterna, type Lanterna } from './lanterna'

/** Primeira tela no escuro: a luz segue o dedo, o mouse ou o foco, e "Acender tudo" dispensa a mira. */
export function Inicio({ loja }: { loja: LojaDaPagina }) {
  const { abrirProduto } = useLoja()
  const movimento = useMovimento()
  const secao = useRef<HTMLElement>(null)
  const luz = useRef<HTMLDivElement>(null)
  const lanterna = useRef<Lanterna>(null)
  const [aceso, setAceso] = useState(false)
  const { nome, produtos, visual } = loja
  const mural = paraMural(produtos)
  const temOQueVer = mural.length > 0 || visual.capaId !== null

  useEffect(() => {
    if (!secao.current || !luz.current) return
    const nova = criarLanterna(secao.current, luz.current, movimento)
    lanterna.current = nova
    return () => {
      nova.parar()
      lanterna.current = null
    }
  }, [movimento, temOQueVer])

  function mirar({ currentTarget, clientX, clientY, timeStamp }: PointerEvent) {
    const { x, y, width, height } = currentTarget.getBoundingClientRect()
    lanterna.current?.mirar((clientX - x) / width, (clientY - y) / height, timeStamp)
  }

  function mirarNoFoco(foto: HTMLElement, instante: number) {
    const area = secao.current?.getBoundingClientRect()
    if (!area || !foto.matches(':focus-visible')) return
    const { x, y, width, height } = foto.getBoundingClientRect()
    lanterna.current?.mirar(
      (x + width / 2 - area.x) / area.width,
      (y + height / 2 - area.y) / area.height,
      instante,
    )
  }

  const letras = [...nome].length
  return (
    <section
      ref={secao}
      id={temOQueVer ? 'lanterna' : 'inicio'}
      className="noite-inicio"
      data-inicio=""
      data-aceso={aceso || undefined}
      onPointerMove={mirar}
      onPointerDown={mirar}
    >
      {mural.length > 0 ? (
        <div className="noite-mural">
          {mural.map((produto, indice) => {
            const repetida = mural.indexOf(produto) !== indice
            const larga = indice === 0 || indice === 5
            return (
              <button
                key={indice}
                type="button"
                aria-label={repetida ? undefined : produto.nome}
                aria-hidden={repetida || undefined}
                tabIndex={repetida ? -1 : undefined}
                onClick={() => abrirProduto(produto.id)}
                onFocus={(evento) => mirarNoFoco(evento.currentTarget, evento.timeStamp)}
              >
                <FotoDaLoja
                  id={produto.fotoId}
                  sizes={larga ? '(max-width: 860px) 60vw, 50vw' : '(max-width: 860px) 40vw, 25vw'}
                  prioridade={indice === 0}
                />
              </button>
            )
          })}
        </div>
      ) : (
        <Capa id={visual.capaId} />
      )}
      {temOQueVer && (
        <div ref={luz} className="noite-luz" aria-hidden="true">
          <span className="noite-breu" />
          <span className="noite-halo" />
        </div>
      )}
      <div className="noite-texto" data-texto-do-inicio="">
        {/* Duas cópias do nome: acender troca só a opacidade da de cima. */}
        <h1 data-letras={letras > 46 ? 'muitas' : letras > 32 ? 'medias' : undefined}>
          {nome}
          <span className="noite-aceso" aria-hidden="true">
            {nome}
          </span>
        </h1>
        {visual.apoio && <p>{visual.apoio}</p>}
        <div className="noite-botoes">
          {temOQueVer && (
            <BotaoDaLoja aria-pressed={aceso} onClick={() => setAceso(!aceso)}>
              {aceso ? 'Apagar' : 'Acender tudo'}
            </BotaoDaLoja>
          )}
          {produtos.length > 0 && (
            <LinkDaSecao variante="contorno" alvo="flores">
              Ver a lista
            </LinkDaSecao>
          )}
        </div>
      </div>
    </section>
  )
}
