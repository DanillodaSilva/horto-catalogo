import { useLayoutEffect, useRef, useState } from 'react'
import { Clube } from '../../clube/Clube'
import { LinkDaSecao } from '../../comum/Botao'
import type { PropsDaPagina } from '../../comum/contrato'
import { FotoDaLoja } from '../../comum/FotoDaLoja'
import { Grade } from '../../comum/Grade'
import { maisNovos } from '../../comum/secoes'
import { useLoja } from '../../comum/useLoja'
import { Frase } from '../petala/Frase'
import { Disco } from './Disco'
import { type CorTocada, FundoVivo } from './FundoVivo'
import { type CorDaLoja, escolhaAtual } from './paleta'
import { SobreEmFaixa } from './SobreEmFaixa'

const LARGAS = { cada: 10, posicoes: [1, 7] }
const ESTOURO = 34

export function Pagina({ loja }: PropsDaPagina) {
  const { estilo, chuva, abrirProduto } = useLoja()
  const { textos } = estilo
  const { visual, produtos } = loja
  const [tocada, setTocada] = useState<(CorTocada & { valor: string }) | null>(null)
  const inicio = useRef<HTMLElement>(null)
  const { cores, cor, produto } = escolhaAtual(
    produtos,
    tocada?.valor ?? null,
    visual.cores.abertura,
  )
  const miniaturas = cores.length ? [] : maisNovos(produtos, 3)

  // Topo, rodapé, janelas e cena ficam fora desta página, e também mudam de cor.
  const corDaPagina = tocada && cor ? cor.valor : null
  useLayoutEffect(() => {
    const raiz = inicio.current?.closest<HTMLElement>('[data-estilo]')
    if (!raiz || !corDaPagina) return
    raiz.dataset.cor = corDaPagina
    return () => {
      delete raiz.dataset.cor
    }
  }, [corDaPagina])

  function tocar({ valor, fundo }: CorDaLoja, botao: HTMLElement) {
    if (valor === cor?.valor) return
    const { x, y, width, height } = botao.getBoundingClientRect()
    setTocada({ valor, cor: fundo, x: x + width / 2, y: y + height / 2 })
    const disco = inicio.current?.querySelector('.disco')?.getBoundingClientRect()
    // Do meio do disco para cima, para não cobrir a pílula do produto.
    if (disco) chuva(disco.x + disco.width / 2, disco.y + disco.height * 0.4, ESTOURO)
  }

  return (
    <>
      <section ref={inicio} id="inicio" className="inicio" data-inicio="">
        <FundoVivo inicial={visual.cores.abertura} tocada={tocada} />
        <div className="inicio-texto" data-texto-do-inicio="">
          <Frase texto={visual.frase} />
          {visual.apoio && <p>{visual.apoio}</p>}
          {cores.length > 0 && (
            <div className="cores" role="group" aria-label="Cores">
              {cores.map((opcao) => (
                <button
                  key={opcao.valor}
                  type="button"
                  aria-label={opcao.nome}
                  aria-pressed={opcao === cor}
                  onClick={(evento) => tocar(opcao, evento.currentTarget)}
                >
                  <span style={{ background: opcao.fundo }} />
                </button>
              ))}
            </div>
          )}
          {miniaturas.length > 1 && (
            <div className="cores">
              {miniaturas.map(({ id, nome, fotoId }) => (
                <button key={id} type="button" aria-label={`Ver ${nome}`} onClick={() => abrirProduto(id)}>
                  <span>
                    <FotoDaLoja id={fotoId} sizes="62px" tamanhoDaFlor={26} />
                  </span>
                </button>
              ))}
            </div>
          )}
          {produtos.length > 0 && <LinkDaSecao alvo="flores">Ver todas as flores</LinkDaSecao>}
        </div>
        <Disco produto={produto} />
      </section>
      <Grade produtos={produtos} titulo="Flores para levar hoje" largas={LARGAS} />
      {cor && <AnelNaGrade ids={cor.produtos.map(({ id }) => id)} />}
      {produtos.length > 0 && <Clube titulo={textos.clubeTitulo} apoio={textos.clubeApoio} />}
      <SobreEmFaixa titulo="Colorido de propósito" />
    </>
  )
}

/** Na grade, os produtos da cor escolhida ganham um anel. A grade é comum e não conhece cores. */
function AnelNaGrade({ ids }: { ids: readonly number[] }) {
  const cartoes = ids.map((id) => `[data-produto="${id}"]`).join(',')
  return (
    <style>{`[data-estilo="cores"] .cartao:is(${cartoes}) .cartao-foto{box-shadow:0 0 0 5px var(--fundo),0 0 0 9px var(--abertura)}`}</style>
  )
}
