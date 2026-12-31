import { Clube } from '../../clube/Clube'
import { LinkDaSecao } from '../../comum/Botao'
import type { PropsDaPagina } from '../../comum/contrato'
import { Grade } from '../../comum/Grade'
import { Sobre } from '../../comum/Sobre'
import { useLoja } from '../../comum/useLoja'
import { Faixa } from './Faixa'
import { Inicio } from './Inicio'
import { paraRoda } from '../../comum/secoes'

const LARGAS = { cada: 10, posicoes: [1, 7] }

export function Pagina({ loja }: PropsDaPagina) {
  const { textos } = useLoja().estilo
  const { produtos } = loja
  const roda = paraRoda(produtos)
  return (
    <>
      <Inicio loja={loja} roda={roda} />
      <Faixa />
      <Grade produtos={produtos} titulo="Escolhe com o olho" largas={LARGAS} />
      {produtos.length > 0 && <Clube titulo={textos.clubeTitulo} apoio={textos.clubeApoio} />}
      <Sobre titulo="Aqui flor não fica séria">
        {roda.length > 0 ? (
          <LinkDaSecao alvo="girar">Girar de novo</LinkDaSecao>
        ) : (
          produtos.length > 0 && <LinkDaSecao alvo="flores">Ver as flores</LinkDaSecao>
        )}
      </Sobre>
    </>
  )
}
