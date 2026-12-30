import { TelaDeEntrar } from '../../gestao/TelaDeEntrar'
import { useTituloDoAdmin } from '../useTituloDoAdmin'

export function Entrar() {
  useTituloDoAdmin('Entrar')
  return (
    <TelaDeEntrar
      titulo="Administração geral"
      aviso="Esta é a administração geral. O painel do horto entra em outro endereço."
    />
  )
}
