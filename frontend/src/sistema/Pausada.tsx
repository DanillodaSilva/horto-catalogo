import { Vazio } from '../componentes/Vazio'
import { useTitulo } from '../util/titulo'
import { TelaCentral } from './TelaCentral'

/** Sem nome, logo nem cores da loja. */
export default function Pausada() {
  useTitulo('Loja indisponível')
  return (
    <TelaCentral>
      <Vazio
        principal
        titulo="Loja temporariamente indisponível por questões internas"
        texto="Tente de novo mais tarde."
      />
    </TelaCentral>
  )
}
