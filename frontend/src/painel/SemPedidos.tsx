import { Link } from 'react-router'
import { estiloDoBotao } from '../componentes/estilos'
import { Vazio } from '../componentes/Vazio'

/** Loja que ainda não recebeu nenhum. */
export function SemPedidos() {
  return (
    <Vazio texto="Nenhum pedido ainda. Coloque seu link no Instagram para receber o primeiro.">
      <Link to="/link" className={estiloDoBotao()}>
        Meu link
      </Link>
    </Vazio>
  )
}
