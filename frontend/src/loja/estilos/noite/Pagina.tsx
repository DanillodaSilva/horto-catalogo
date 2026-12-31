import { Clube } from '../../clube/Clube'
import { LinkDaSecao } from '../../comum/Botao'
import type { PropsDaPagina } from '../../comum/contrato'
import { Grade } from '../../comum/Grade'
import { Sobre } from '../../comum/Sobre'
import { useLoja } from '../../comum/useLoja'
import { Inicio } from './Inicio'

const LARGAS = { cada: 4, posicoes: [1] }

export function Pagina({ loja }: PropsDaPagina) {
  const { textos } = useLoja().estilo
  const { visual, produtos } = loja
  const temProdutos = produtos.length > 0
  return (
    <>
      <Inicio loja={loja} />
      <Grade produtos={produtos} titulo="Abertas depois do sol" colunas={3} largas={LARGAS} />
      {temProdutos && <Clube titulo={textos.clubeTitulo} apoio={textos.clubeApoio} />}
      <Sobre titulo={visual.frase}>
        {temProdutos && <LinkDaSecao alvo="flores">Escolher agora</LinkDaSecao>}
      </Sobre>
    </>
  )
}
