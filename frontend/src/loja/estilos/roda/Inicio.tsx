import { type CSSProperties, Fragment, useEffect, useRef, useState } from 'react'
import type { ProdutoPublico } from '../../../api/tipos'
import { formatarPreco } from '../../../util/preco'
import { BotaoDaLoja } from '../../comum/Botao'
import { Capa, FotoDaLoja } from '../../comum/FotoDaLoja'
import { maisNovos } from '../../comum/secoes'
import { useLoja } from '../../comum/useLoja'
import type { LojaDaPagina } from '../../filtro'
import { useMovimento } from '../../vivo/modoLeve'
import { Disco } from './Disco'
import { giroAte, petalaNoAlto, sortear } from './sorteio'

const PETALAS_NO_FIM = 34

/** Primeira tela com a roda. Com menos de 4 fotos à venda (`roda` vazia), uma foto só. */
export function Inicio({ loja, roda }: { loja: LojaDaPagina; roda: readonly ProdutoPublico[] }) {
  const { abrirProduto, chuva } = useLoja()
  const movimento = useMovimento()
  const disco = useRef<HTMLDivElement>(null)
  const cartao = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const giroEmCurso = useRef<Animation>(null)
  // O cartão mostra sempre a pétala que está no alto: o sorteado sai do giro, não o contrário.
  const [giro, setGiro] = useState(0)
  const [mostrado, setMostrado] = useState(0)
  const [girando, setGirando] = useState(false)
  const [anuncio, setAnuncio] = useState('')

  useEffect(
    () => () => {
      const animacao = giroEmCurso.current
      giroEmCurso.current = null
      animacao?.cancel()
    },
    [],
  )

  const { frase, apoio, capaId } = loja.visual
  const temRoda = roda.length > 0
  const novos = maisNovos(loja.produtos, loja.produtos.length)
  const escolhido = temRoda ? roda[mostrado] : (novos.find(({ fotoId }) => fotoId) ?? novos[0])

  function parou(final: number) {
    giroEmCurso.current = null
    const petala = petalaNoAlto(final)
    const produto = roda[petala]
    setGirando(false)
    setMostrado(petala)
    if (produto) setAnuncio(`${produto.nome}, ${formatarPreco(produto.precoCentavos)}`)
  }

  function girar() {
    if (giroEmCurso.current) return
    const leve = movimento === 'leve'
    const final = giroAte(giro, sortear(roda, mostrado), leve ? 1 : 4)
    setGiro(final)
    if (movimento === 'parado' || !disco.current?.animate) return parou(final)

    setAnuncio('')
    setGirando(true)
    const animacao = disco.current.animate(
      [
        { transform: `rotate(${giro}deg)` },
        {
          transform: `rotate(${giro - 16}deg)`,
          offset: 0.09,
          easing: 'cubic-bezier(.12,.75,.12,1)',
        },
        { transform: `rotate(${final + 7}deg)`, offset: 0.92, easing: 'ease-in-out' },
        { transform: `rotate(${final}deg)` },
      ],
      { duration: leve ? 1200 : 3300 },
    )
    giroEmCurso.current = animacao
    animacao.finished.then(
      () => {
        parou(final)
        cartao.current?.animate(
          [{ transform: 'translateY(70px) rotate(12deg) scale(.4)', opacity: 0 }, {}],
          { duration: 600, easing: 'cubic-bezier(.3,1.8,.5,1)' },
        )
        const miolo = botao.current?.getBoundingClientRect()
        // Do miolo para cima: as pétalas não cobrem o cartão, que no celular fica embaixo.
        if (miolo) chuva(miolo.x + miolo.width / 2, miolo.y - miolo.height / 4, PETALAS_NO_FIM)
      },
      () => {
        // A pessoa parou as animações no meio: vale a pétala que já estava escolhida.
        if (giroEmCurso.current === animacao) parou(final)
      },
    )
  }

  const letras = [...frase].length
  return (
    <section id={temRoda ? 'girar' : 'inicio'} className="roda-inicio" data-inicio="">
      <div className="roda-texto" data-texto-do-inicio="">
        <h1 data-letras={letras > 46 ? 'muitas' : letras > 32 ? 'medias' : undefined}>
          {frase.split(/\s+/).map((palavra, indice) => (
            <Fragment key={indice}>
              {indice > 0 && ' '}
              <span style={{ '--vez': Math.min(indice, 7) } as CSSProperties}>{palavra}</span>
            </Fragment>
          ))}
        </h1>
        {apoio && <p>{apoio}</p>}
      </div>
      {temRoda ? (
        <div className="roda-quadro">
          <i className="roda-seta" aria-hidden="true" />
          <div className="roda-nasce">
            <Disco ref={disco} produtos={roda} giro={giro} />
          </div>
          <button
            ref={botao}
            type="button"
            className="roda-gira"
            aria-disabled={girando || undefined}
            onClick={girar}
          >
            <span>{girando ? 'Ôôô' : 'Gira!'}</span>
          </button>
        </div>
      ) : (
        <div className="roda-quadro roda-unica">
          {escolhido?.fotoId ? (
            <FotoDaLoja
              id={escolhido.fotoId}
              sizes="(max-width: 600px) 60vw, (max-width: 860px) 512px, 720px"
              prioridade
            />
          ) : (
            <Capa id={capaId} sizes="(max-width: 600px) 60vw, 720px" />
          )}
        </div>
      )}
      {escolhido && (
        <div ref={cartao} className="roda-cartao">
          <p>
            <strong>{escolhido.nome}</strong>
            <span>{formatarPreco(escolhido.precoCentavos)}</span>
          </p>
          <BotaoDaLoja onClick={() => abrirProduto(escolhido.id)}>Quero essa</BotaoDaLoja>
        </div>
      )}
      <p className="so-leitor" aria-live="polite">
        {anuncio}
      </p>
    </section>
  )
}
