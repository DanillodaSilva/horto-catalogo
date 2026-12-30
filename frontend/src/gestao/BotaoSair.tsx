import { Botao } from '../componentes/Botao'
import { useSair } from './useSair'

/** Fora do menu: na troca de senha e, no celular, dentro de "Conta". */
export function BotaoSair({ className }: { className?: string }) {
  const { saindo, sair } = useSair()
  return (
    <Botao variante="contorno" className={className} ocupado={saindo} textoOcupado="Saindo" onClick={sair}>
      Sair
    </Botao>
  )
}
