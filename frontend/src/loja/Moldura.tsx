import { ShoppingBag } from 'lucide-react'
import { classes, estiloDoBotao } from '../componentes/estilos'
import { Icone } from '../componentes/Icone'
import { Logo } from '../componentes/Logo'
import { formatarDias } from '../util/datas'
import { contar } from '../util/texto'
import { formatarWhatsapp, linkDoWhatsapp } from '../util/whatsapp'
import type { LojaDaPagina } from './filtro'
import { LinkDaLoja } from './partes'

export function Topo({
  loja,
  unidades,
  previa,
}: {
  loja: Pick<LojaDaPagina, 'nome' | 'visual'>
  unidades: number
  previa?: boolean
}) {
  return (
    <header
      className={classes(
        'px-margem flex items-center justify-between gap-3 bg-faixa py-2.5',
        !previa && 'sticky top-0 z-4',
      )}
    >
      <LinkDaLoja previa={previa} para="/" className="flex min-h-11 items-center gap-[11px]">
        <Logo nome={loja.nome} logoId={loja.visual.logoId} />
        <span className="font-titulo line-clamp-2 text-[23px] leading-[1.15] wrap-anywhere">
          {loja.nome}
        </span>
      </LinkDaLoja>
      <LinkDaLoja
        previa={previa}
        para="/lista"
        rotulo={`Minha lista, ${contar(unidades, 'item', 'itens')}`}
        className={classes(estiloDoBotao('cheio'), 'flex-none bg-papel! text-texto!')}
      >
        <Icone de={ShoppingBag} />
        {unidades}
      </LinkDaLoja>
    </header>
  )
}

export function Rodape({ loja, previa }: { loja: LojaDaPagina; previa?: boolean }) {
  const { nome, cidade, whatsapp, diasSemana } = loja
  const estiloDoLink = '-my-[9px] inline-flex min-h-11 items-center text-preco underline underline-offset-4'
  return (
    <footer className="px-margem grid justify-items-start gap-1.5 bg-faixa pt-[30px] pb-[110px] @3xl:pb-12">
      <h2 className="text-h3 wrap-anywhere">{nome}</h2>
      {cidade && <p className="wrap-anywhere">{cidade}</p>}
      <p>
        WhatsApp:{' '}
        {previa ? (
          <span className={estiloDoLink}>{formatarWhatsapp(whatsapp)}</span>
        ) : (
          <a href={linkDoWhatsapp(whatsapp)} className={estiloDoLink}>
            {formatarWhatsapp(whatsapp)}
          </a>
        )}
      </p>
      <p>Atendimento: {formatarDias(diasSemana)}</p>
      <LinkDaLoja previa={previa} para="/privacidade" className={estiloDoLink}>
        Privacidade
      </LinkDaLoja>
    </footer>
  )
}
