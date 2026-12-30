import { MessageCircle } from 'lucide-react'
import { BotaoDaLoja } from '../comum/Botao'

export function Conferir({
  mensagem,
  cartaoCortado,
  ocupado,
  erro,
  aoEnviar,
  aoVoltar,
}: {
  mensagem: string
  cartaoCortado: boolean
  ocupado: boolean
  erro: string | null
  aoEnviar(): void
  aoVoltar(): void
}) {
  return (
    <div className="passo">
      <p>É esta a mensagem que a loja recebe, já com tudo preenchido:</p>
      <p className="mensagem">{mensagem}</p>
      {cartaoCortado && (
        <p className="atencao" role="status">
          O cartão ficou grande demais e foi encurtado. Confira.
        </p>
      )}
      {erro && (
        <p className="falha" role="alert">
          {erro}
        </p>
      )}
      {/* Ocupado não usa disabled, que tiraria o foco. */}
      <BotaoDaLoja
        aria-disabled={ocupado || undefined}
        aria-busy={ocupado || undefined}
        onClick={() => {
          if (!ocupado) aoEnviar()
        }}
      >
        <MessageCircle size={20} strokeWidth={1.8} aria-hidden="true" />
        {ocupado ? 'Enviando' : erro ? 'Tentar de novo' : 'Enviar no WhatsApp'}
      </BotaoDaLoja>
      <p className="nota">
        O número do pedido entra ao enviar. Seus dados vão só nesta mensagem; a loja guarda no
        sistema apenas o pedido.
      </p>
      <BotaoDaLoja
        variante="contorno"
        aria-disabled={ocupado || undefined}
        onClick={() => {
          if (!ocupado) aoVoltar()
        }}
      >
        Corrigir dados
      </BotaoDaLoja>
    </div>
  )
}
