import { useTitulo } from '../util/titulo'
import { TelaCentral } from './TelaCentral'

/** Endereço que não é de ninguém: sem botão, nome do sistema nem lista de hortos. */
export default function NaoEncontrada() {
  useTitulo('Página não encontrada')
  return (
    <TelaCentral>
      <h1>Página não encontrada</h1>
      <p>Confira o endereço e tente de novo.</p>
    </TelaCentral>
  )
}
