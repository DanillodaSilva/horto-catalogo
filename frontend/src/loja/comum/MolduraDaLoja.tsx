import { Component, type ReactNode } from 'react'
import './loja.css'
import { EstiloNeutro } from './EstiloNeutro'
import { Rodape } from './Rodape'
import { Topo } from './Topo'
import { useLoja } from './useLoja'

/** Se a página de um estilo quebrar ao desenhar, vale a neutra: a loja nunca fica em branco. */
class LimiteDoEstilo extends Component<
  { reserva: ReactNode; children: ReactNode },
  { quebrou: boolean }
> {
  override state = { quebrou: false }

  static getDerivedStateFromError() {
    return { quebrou: true }
  }

  override render() {
    return this.state.quebrou ? this.props.reserva : this.props.children
  }
}

function PaginaDoEstilo() {
  const { loja, estilo, previa } = useLoja()
  const { Pagina } = estilo
  return (
    <LimiteDoEstilo reserva={<EstiloNeutro.Pagina loja={loja} previa={previa} />}>
      <Pagina loja={loja} previa={previa} />
    </LimiteDoEstilo>
  )
}

const SEM_MENU = [] as const

/** A página do estilo, com topo e rodapé. É a mesma no site e na prévia da administração. */
export function MolduraDaLoja({
  texto,
  faixa,
  children,
}: {
  /** Privacidade ou 404, no lugar da página do estilo. */
  texto?: ReactNode
  /** Entre o topo e o conteúdo. */
  faixa?: ReactNode
  /** Janelas, pétalas, aviso e abertura: por cima, e ainda com as cores e o CSS do estilo. */
  children?: ReactNode
}) {
  const { estilo, loja } = useLoja()
  const nome = estilo === EstiloNeutro ? 'neutro' : loja.visual.modelo.toLowerCase()
  const pagina = !texto
  const temFlores = pagina && loja.produtos.length > 0
  return (
    <div className="loja" data-estilo={nome}>
      <a href={temFlores ? '#flores' : '#conteudo'} className="pular">
        {temFlores ? 'Pular para as flores' : 'Pular para o conteúdo'}
      </a>
      <Topo navegacao={pagina ? estilo.navegacao : SEM_MENU} pagina={pagina} />
      {faixa}
      <main id="conteudo" tabIndex={-1}>
        {texto ?? <PaginaDoEstilo />}
      </main>
      <Rodape />
      {children}
    </div>
  )
}
