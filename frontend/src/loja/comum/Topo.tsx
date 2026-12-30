import { ShoppingBag } from 'lucide-react'
import { type RefObject, useLayoutEffect, useRef } from 'react'
import { Logo } from '../../componentes/Logo'
import { contar } from '../../util/texto'
import { useFavoritas } from '../favoritas/favoritas'
import { useSacola } from '../sacola/estado'
import { DesenhoDoCoracao } from '../vivo/Coracao'
import type { DefinicaoDoEstilo } from './contrato'
import { LinkDaLoja } from './LinkDaLoja'
import { useLoja } from './useLoja'

const ALTURA = 71

/**
 * Transparente só enquanto o texto da primeira tela está inteiro abaixo dele. Direto no elemento:
 * rolar não redesenha nada.
 */
function useSolido(topo: RefObject<HTMLElement | null>, pagina: boolean) {
  useLayoutEffect(() => {
    const barra = topo.current
    const documento = barra?.ownerDocument
    const janela = documento?.defaultView
    // O título, e não o bloco: a folga em volta dele pode passar por baixo da barra.
    const texto = pagina ? documento?.querySelector('[data-texto-do-inicio] h1') : null
    if (!barra) return
    if (!janela?.IntersectionObserver || !texto) {
      barra.toggleAttribute('data-solido', true)
      return
    }
    barra.toggleAttribute('data-solido', false)
    const observador = new janela.IntersectionObserver(
      (entradas) => {
        const parte = entradas.at(-1)?.intersectionRatio ?? 0
        barra.toggleAttribute('data-solido', parte < 0.98)
      },
      // Só a borda de cima importa: embaixo, a página inteira conta como à vista.
      // Na prévia, a margem só vale com o documento do quadro como raiz.
      {
        root: janela.frameElement ? documento : null,
        rootMargin: `-${ALTURA}px 0px 100000px 0px`,
        threshold: [0, 0.98],
      },
    )
    observador.observe(texto)
    return () => observador.disconnect()
  }, [topo, pagina])
}

/** Esconde o item cuja seção não existe nesta loja. Aqui a página já está no documento. */
function useSoSecoesQueExistem(
  topo: RefObject<HTMLElement | null>,
  navegacao: DefinicaoDoEstilo['navegacao'],
) {
  const { loja } = useLoja()
  useLayoutEffect(() => {
    topo.current?.querySelectorAll<HTMLAnchorElement>('nav a').forEach((item) => {
      const alvo = item.ownerDocument.getElementById(item.hash.slice(1))
      item.hidden = alvo === null
    })
  }, [topo, navegacao, loja])
}

export function Topo({
  navegacao,
  pagina = true,
}: {
  navegacao: DefinicaoDoEstilo['navegacao']
  /** Falso em privacidade e 404: sólido e sem menu. */
  pagina?: boolean
}) {
  const { loja, abrirSacola, abrirFavoritas } = useLoja()
  const { unidades } = useSacola()
  const { ids } = useFavoritas()
  const topo = useRef<HTMLElement>(null)
  useSolido(topo, pagina)
  useSoSecoesQueExistem(topo, navegacao)
  return (
    <header ref={topo} className="topo">
      <span className="topo-fundo" aria-hidden="true" />
      <LinkDaLoja
        para="/"
        className="marca"
        aoTocar={() => topo.current?.ownerDocument.defaultView?.scrollTo(0, 0)}
      >
        {loja.visual.logoId && <Logo nome={loja.nome} logoId={loja.visual.logoId} />}
        <span data-longo={[...loja.nome].length > 18 || undefined}>{loja.nome}</span>
      </LinkDaLoja>
      {navegacao.length > 0 && (
        <nav aria-label="Seções da loja">
          {navegacao.map(({ rotulo, alvo }) => (
            <a key={alvo} href={`#${alvo}`}>
              {rotulo}
            </a>
          ))}
        </nav>
      )}
      <button
        type="button"
        className="topo-favoritas"
        data-favoritas=""
        aria-label={`Favoritas, ${ids.length}`}
        onClick={abrirFavoritas}
      >
        <DesenhoDoCoracao />
        {ids.length > 0 && <span className="contador">{ids.length}</span>}
      </button>
      <button
        type="button"
        className="topo-sacola"
        data-sacola=""
        aria-label={`Abrir sacola, ${contar(unidades, 'item', 'itens')}`}
        onClick={abrirSacola}
      >
        <ShoppingBag size={20} strokeWidth={1.8} aria-hidden="true" />
        <span>{unidades}</span>
      </button>
    </header>
  )
}
