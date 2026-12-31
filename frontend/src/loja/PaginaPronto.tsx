import { MessageCircle } from 'lucide-react'
import { Link } from 'react-router'
import type { LojaPublica } from '../api/tipos'
import { avisarCopia } from '../componentes/avisar'
import { Botao } from '../componentes/Botao'
import { classes, estiloDoBotao } from '../componentes/estilos'
import { Icone } from '../componentes/Icone'
import { Vazio } from '../componentes/Vazio'
import { copiar } from '../util/copiar'
import { useTitulo } from '../util/titulo'
import { linkDoWhatsapp } from '../util/whatsapp'
import { textoDoPedido } from './guardado'
import { VerAsFlores } from './partes'

export function PaginaPronto({ loja }: { loja: LojaPublica }) {
  const texto = textoDoPedido()
  useTitulo('Pedido pronto', loja.nome)
  if (!texto) {
    return (
      <section className="px-margem pt-7 pb-[110px]">
        <Vazio
          principal
          titulo="Nenhum pedido aberto"
          texto="Escolha uma flor para começar."
        >
          <VerAsFlores />
        </Vazio>
      </section>
    )
  }
  return (
    <section className="px-margem pt-7 pb-[110px]">
      <div className="mx-auto grid max-w-estreita gap-[18px]">
        <h1>Pedido pronto</h1>
        <p>O pedido só chega à loja quando você envia a mensagem no WhatsApp.</p>
        <p className="max-w-none rounded-[4px_18px_18px_18px] bg-faixa p-[18px] whitespace-pre-wrap wrap-anywhere">
          {texto}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <a href={linkDoWhatsapp(loja.whatsapp, texto)} className={estiloDoBotao()}>
            <Icone de={MessageCircle} />
            Abrir o WhatsApp de novo
          </a>
          <Botao
            variante="contorno"
            onClick={async () => avisarCopia(await copiar(texto), 'Mensagem copiada')}
          >
            Copiar mensagem
          </Botao>
        </div>
        <Link to="/" className={classes(estiloDoBotao('texto'), 'justify-self-start')}>
          Voltar à loja
        </Link>
      </div>
    </section>
  )
}
