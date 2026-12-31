import { Clube } from '../../clube/Clube'
import { LinkDaSecao } from '../../comum/Botao'
import type { PropsDaPagina } from '../../comum/contrato'
import { Capa } from '../../comum/FotoDaLoja'
import { Grade } from '../../comum/Grade'
import { Sobre } from '../../comum/Sobre'
import { useLoja } from '../../comum/useLoja'
import { Folhas } from './Folhas'
import { Luz } from './Luz'

const LARGAS = { cada: 5, posicoes: [4] }

export function Pagina({ loja }: PropsDaPagina) {
  const { textos } = useLoja().estilo
  const { visual, produtos } = loja
  const letras = [...visual.frase].length
  const aVenda = produtos.some(({ emFalta }) => !emFalta)
  return (
    <>
      <section id="inicio" className="inicio" data-inicio="">
        <div className="inicio-cena">
          <Capa id={visual.capaId} />
          <Folhas />
          <div className="inicio-texto" data-texto-do-inicio="">
            <h1 data-letras={letras > 46 ? 'muitas' : letras > 32 ? 'medias' : undefined}>
              {visual.frase}
            </h1>
            {visual.apoio && <p>{visual.apoio}</p>}
            {aVenda && <LinkDaSecao alvo="luz">Achar a minha planta</LinkDaSecao>}
          </div>
        </div>
      </section>
      <Luz />
      <Grade produtos={produtos} titulo="Todas as plantas" colunas={3} largas={LARGAS} />
      {produtos.length > 0 && <Clube titulo={textos.clubeTitulo} apoio={textos.clubeApoio} />}
      <Sobre titulo="Planta boa é planta certa">
        {aVenda && <LinkDaSecao alvo="luz">Escolher pela luz</LinkDaSecao>}
      </Sobre>
    </>
  )
}
