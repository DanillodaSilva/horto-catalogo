import { useEffect, useRef } from 'react'
import { formatarDias } from '../../util/datas'
import { formatarWhatsapp, linkDoWhatsapp } from '../../util/whatsapp'
import { escolherMovimento, useMovimento } from '../vivo/modoLeve'
import { LinkDaLoja } from './LinkDaLoja'
import { useLoja } from './useLoja'

/** Quanto do rodapé precisa entrar na tela para o enfeite se mostrar. */
const APARECE = 0.2

/**
 * Marca o rodapé para o CSS dos estilos: `data-enfeite` é "espera" até ele aparecer e "pronto" daí
 * em diante; `data-a-vista` liga e desliga. Sem observador, nenhuma marca: tudo nasce no estado final.
 */
function useEnfeite() {
  const rodape = useRef<HTMLElement>(null)
  useEffect(() => {
    const elemento = rodape.current
    const janela = elemento?.ownerDocument.defaultView
    if (!elemento || !janela?.IntersectionObserver) return
    elemento.dataset.enfeite ??= 'espera'
    const observador = new janela.IntersectionObserver(
      (entradas) => {
        const agora = entradas.at(-1)
        if (!agora) return
        elemento.toggleAttribute('data-a-vista', agora.isIntersecting)
        if (agora.intersectionRatio >= APARECE) elemento.dataset.enfeite = 'pronto'
      },
      { threshold: [0, APARECE] },
    )
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [])
  return rodape
}

/** O conteúdo é um só. O estilo entrega o desenho (`enfeiteDoRodape`) e a composição, no CSS dele. */
export function Rodape() {
  const { loja, previa, estilo } = useLoja()
  // Na prévia o movimento é sempre "parado", mas o botão mostra o que o cliente vê.
  const parado = useMovimento() === 'parado' && !previa
  const rodape = useEnfeite()
  const { nome, cidade, whatsapp, diasSemana } = loja
  const { enfeiteDoRodape: Enfeite } = estilo
  return (
    <footer ref={rodape} className="rodape">
      <div className="rodape-enfeite" aria-hidden="true">
        {Enfeite && <Enfeite />}
      </div>
      <strong
        className="rodape-nome"
        data-nome={nome}
        data-longo={[...nome].length > 20 || undefined}
      >
        {nome}
      </strong>
      <p className="rodape-dados">
        {cidade && `${cidade} · `}Atendimento: {formatarDias(diasSemana)}
      </p>
      <div className="rodape-contato">
        {previa ? (
          <span className="botao">Falar no WhatsApp</span>
        ) : (
          <a
            href={linkDoWhatsapp(whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
            className="botao"
          >
            Falar no WhatsApp
          </a>
        )}
        <span className="rodape-numero">{formatarWhatsapp(whatsapp)}</span>
      </div>
      <div className="rodape-fim">
        <LinkDaLoja para="/privacidade">Privacidade</LinkDaLoja>
        <button
          type="button"
          className="rodape-animacoes"
          onClick={previa ? undefined : () => escolherMovimento(parado ? 'ligado' : 'parado')}
        >
          {parado ? 'Ligar animações' : 'Parar animações'}
        </button>
      </div>
    </footer>
  )
}
