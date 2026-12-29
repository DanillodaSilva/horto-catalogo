import type { LojaPublica } from '../api/tipos'
import { Voltar } from '../componentes/Voltar'
import { useTitulo } from '../util/titulo'
import { formatarWhatsapp, linkDoWhatsapp } from '../util/whatsapp'

export function PaginaPrivacidade({ loja }: { loja: LojaPublica }) {
  useTitulo('Privacidade', loja.nome)
  return (
    <section className="px-margem pt-7 pb-[110px]">
      <div className="mx-auto grid max-w-estreita gap-[18px]">
        <Voltar para="/">Voltar à loja</Voltar>
        <h1>Privacidade</h1>
        <h2>O que fica no seu navegador</h2>
        <p>
          A sua lista fica guardada neste aparelho por 7 dias. O texto do último pedido fica só
          nesta aba e some quando você a fecha. Este site não usa cookies de propaganda nem de
          medição.
        </p>
        <h2>O que o pedido guarda</h2>
        <p>
          Quando você toca em Pedir pelo WhatsApp, guardamos o número do pedido, os produtos, as
          quantidades, os valores, a data e se é retirada ou entrega. Não guardamos no pedido o seu
          nome, telefone, endereço nem a mensagem do cartão.
        </p>
        <h2>O que vai pelo WhatsApp</h2>
        <p>
          A mensagem é enviada por você, do seu WhatsApp. A partir daí, a conversa é entre você e a
          loja.
        </p>
        <h2>Fale com a loja</h2>
        <p>
          Dúvidas ou pedidos sobre os seus dados: {loja.nome}, WhatsApp{' '}
          <a
            href={linkDoWhatsapp(loja.whatsapp)}
            className="text-preco underline underline-offset-4"
          >
            {formatarWhatsapp(loja.whatsapp)}
          </a>
          .
        </p>
      </div>
    </section>
  )
}
