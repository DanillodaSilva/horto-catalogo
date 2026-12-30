import { Clube } from '../../clube/Clube'
import { LinkDaSecao } from '../../comum/Botao'
import type { PropsDaPagina } from '../../comum/contrato'
import { Capa } from '../../comum/FotoDaLoja'
import { Grade } from '../../comum/Grade'
import { maisNovos } from '../../comum/secoes'
import { Sobre } from '../../comum/Sobre'
import { useLoja } from '../../comum/useLoja'
import { Fila } from './Fila'

const LARGAS = { cada: 10, posicoes: [3] }

export function Pagina({ loja }: PropsDaPagina) {
  const { textos } = useLoja().estilo
  const { visual, produtos } = loja
  const naFila = maisNovos(produtos, 8)
  const temProdutos = produtos.length > 0
  const letras = [...visual.frase].length
  return (
    <>
      <section id="inicio" className="traco-inicio" data-inicio="">
        <Capa id={visual.capaId} />
        <div className="traco-texto" data-texto-do-inicio="">
          <h1 data-letras={letras > 46 ? 'muitas' : letras > 32 ? 'medias' : undefined}>
            {visual.frase}
          </h1>
          {(visual.apoio || temProdutos) && (
            <div className="traco-pilula">
              {visual.apoio && <p>{visual.apoio}</p>}
              {temProdutos && (
                <LinkDaSecao alvo={naFila.length ? 'fila' : 'flores'}>Ver as hastes</LinkDaSecao>
              )}
            </div>
          )}
        </div>
      </section>
      {naFila.length > 0 && <Fila produtos={naFila} />}
      <Grade produtos={produtos} titulo="Todas as hastes" largas={LARGAS} />
      {temProdutos && <Clube titulo={textos.clubeTitulo} apoio={textos.clubeApoio} />}
      <Sobre titulo="Um vidro basta">
        {temProdutos && <LinkDaSecao alvo="flores">Escolher uma haste</LinkDaSecao>}
      </Sobre>
    </>
  )
}
