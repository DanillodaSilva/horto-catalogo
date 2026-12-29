import { TelaDeEntrar } from '../../gestao/TelaDeEntrar'
import { useTituloDoAdmin } from '../useTituloDoAdmin'

export function Entrar() {
  useTituloDoAdmin('Entrar')
  return <TelaDeEntrar titulo="Administração geral" />
}
