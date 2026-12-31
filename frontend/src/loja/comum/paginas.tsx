import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { formatarWhatsapp, linkDoWhatsapp } from '../../util/whatsapp'
import { useLoja } from './useLoja'

function PaginaDeTexto({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <article className="pagina-de-texto">
      <h1>{titulo}</h1>
      {children}
    </article>
  )
}

export function PaginaPrivacidade() {
  const { loja } = useLoja()
  return (
    <PaginaDeTexto titulo="Privacidade">
      <Link to="/" className="voltar">
        Voltar à loja
      </Link>
      <h2>O que fica no seu navegador</h2>
      <p>
        A sua sacola fica neste aparelho por 7 dias. As favoritas ficam até você tirar. Este site
        não usa cookies de propaganda nem de medição.
      </p>
      <h2>Seus dados de entrega</h2>
      <p>
        Nome, telefone, endereço e mensagem do cartão ficam só nesta aba enquanto você preenche.
        Eles não são gravados por este site e somem quando você fecha a página.
      </p>
      <h2>O que o pedido guarda</h2>
      <p>
        Quando você envia, guardamos o número do pedido, os produtos, as quantidades, os valores, a
        assinatura escolhida, o dia, o período e se é retirada ou entrega.
      </p>
      <h2>O que vai pelo WhatsApp</h2>
      <p>
        Ao tocar em "Abrir o WhatsApp", o texto com os seus dados passa para o WhatsApp e pode ficar
        no histórico deste navegador. A loja só recebe quando você envia a mensagem. A partir daí, a
        conversa é entre você e ela.
      </p>
      <h2>Fale com a loja</h2>
      <p>
        Dúvidas ou pedidos sobre os seus dados: {loja.nome}, WhatsApp{' '}
        <a href={linkDoWhatsapp(loja.whatsapp)} target="_blank" rel="noopener noreferrer">
          {formatarWhatsapp(loja.whatsapp)}
        </a>
        .
      </p>
    </PaginaDeTexto>
  )
}

export function PaginaInexistente() {
  return (
    <PaginaDeTexto titulo="Página não encontrada">
      <p>O endereço pode ter mudado. As flores continuam na loja.</p>
      <Link to="/" className="botao">
        Ver as flores
      </Link>
    </PaginaDeTexto>
  )
}
