import { Clube } from '../clube/Clube'
import { LinkDaSecao } from './Botao'
import type { PropsDaPagina } from './contrato'
import { Capa } from './FotoDaLoja'
import { Grade } from './Grade'
import { Sobre } from './Sobre'
import { useLoja } from './useLoja'

export function PaginaNeutra({ loja }: PropsDaPagina) {
  const { textos } = useLoja().estilo
  const { visual, produtos } = loja
  return (
    <>
      <section id="inicio" className="neutro-inicio" data-inicio="">
        <Capa id={visual.capaId} />
        <div className="neutro-texto" data-texto-do-inicio="">
          <h1 data-letras={[...visual.frase].length > 46 ? 'muitas' : undefined}>{visual.frase}</h1>
          {visual.apoio && <p>{visual.apoio}</p>}
          {produtos.length > 0 && <LinkDaSecao alvo="flores">Ver as flores</LinkDaSecao>}
        </div>
      </section>
      <Grade produtos={produtos} titulo="Flores da estação" />
      <Clube titulo={textos.clubeTitulo} apoio={textos.clubeApoio} />
      <Sobre titulo="Sobre a loja" />
    </>
  )
}

export function AberturaNeutra({ nome }: { nome: string }) {
  return (
    <div className="neutro-abertura">
      <strong>{nome}</strong>
    </div>
  )
}
