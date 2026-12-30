import { TelaDeEntrar } from '../../gestao/TelaDeEntrar'
import { useTituloDoPainel } from '../useTituloDoPainel'

export function Entrar() {
  useTituloDoPainel('Entrar')
  return (
    <TelaDeEntrar
      titulo="Painel do horto"
      apoio="Esqueceu a senha? Fale com o suporte."
      aviso="Este é o painel do horto. A administração geral entra em outro endereço."
    />
  )
}
