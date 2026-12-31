import { Link } from 'react-router'
import { estiloDoBotao } from '../componentes/estilos'
import { TelaCentral } from './TelaCentral'

/** Rota "*" do painel e do admin. O título da aba é de cada parte. */
export function RotaNaoEncontrada() {
  return (
    <TelaCentral>
      <h1>Página não encontrada</h1>
      <p>Confira o endereço ou volte ao começo.</p>
      <Link to="/" className={estiloDoBotao()}>
        Voltar ao começo
      </Link>
    </TelaCentral>
  )
}
