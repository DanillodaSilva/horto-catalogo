import { Clube } from '../../clube/Clube'
import { LinkDaSecao } from '../../comum/Botao'
import type { PropsDaPagina } from '../../comum/contrato'
import { Capa } from '../../comum/FotoDaLoja'
import { LARGURA_NA_PETALA } from '../../comum/primeiraFoto'
import { Grade } from '../../comum/Grade'
import { Sobre } from '../../comum/Sobre'
import { useLoja } from '../../comum/useLoja'
import { Cartao } from './Cartao'
import { faixaSome } from './escolhas'
import { Frase } from './Frase'
import { Ocasioes } from './Ocasioes'

const LARGAS = { cada: 10, posicoes: [1, 6] }

export function Pagina({ loja }: PropsDaPagina) {
  const { textos } = useLoja().estilo
  const { visual, produtos } = loja
  const temProduto = produtos.length > 0
  const aVenda = produtos.some(({ emFalta }) => !emFalta)
  return (
    <>
      <section
        id="inicio"
        className="inicio"
        data-inicio=""
        data-faixa-some={faixaSome(visual.cores) || undefined}
      >
        <Capa id={visual.capaId} sizes={LARGURA_NA_PETALA} />
        <div className="inicio-texto" data-texto-do-inicio="">
          <Frase texto={visual.frase} />
          {visual.apoio && <p>{visual.apoio}</p>}
          {temProduto && (
            <div className="inicio-botoes">
              {aVenda && <LinkDaSecao alvo="ocasiao">Achar o buquê certo</LinkDaSecao>}
              <LinkDaSecao alvo="flores" variante="contorno">
                Ver todas as flores
              </LinkDaSecao>
            </div>
          )}
        </div>
      </section>
      <Ocasioes />
      <Grade produtos={produtos} titulo="Flores da estação" largas={LARGAS} />
      {temProduto && <Cartao />}
      {temProduto && <Clube titulo={textos.clubeTitulo} apoio={textos.clubeApoio} />}
      <Sobre titulo="Feito sem pressa">
        {temProduto && <LinkDaSecao alvo="flores">Escolher flores</LinkDaSecao>}
      </Sobre>
    </>
  )
}
