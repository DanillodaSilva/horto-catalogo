import type { LucideIcon } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { urlFoto } from '../api/foto'
import { Foto } from '../componentes/Foto'
import { classes, estiloDoBotao, gradeDeProdutos, gradeDesencontrada } from '../componentes/estilos'
import { Icone } from '../componentes/Icone'
import { Preco } from '../componentes/Preco'
import { Selo } from '../componentes/Selo'
import type { ProdutoPublico } from '../api/tipos'

/** Link do site. Na prévia do admin é só texto: nada sai do lugar. */
export function LinkDaLoja({
  previa,
  para,
  rotulo,
  className,
  children,
}: {
  previa?: boolean
  para: string
  rotulo?: string
  className?: string
  children: ReactNode
}) {
  if (previa) return <span className={className}>{children}</span>
  return (
    <Link to={para} className={className} aria-label={rotulo}>
      {children}
    </Link>
  )
}

/** O h1 da tela. Na prévia não é título: a página do admin já tem o dela. */
export function Titulo({
  previa,
  className,
  children,
}: {
  previa?: boolean
  className: string
  children: ReactNode
}) {
  const estilo = classes('wrap-anywhere', className)
  if (previa) return <p className={classes('font-titulo text-balance', estilo)}>{children}</p>
  return <h1 className={estilo}>{children}</h1>
}

export function VerAsFlores() {
  return (
    <Link to="/" className={estiloDoBotao()}>
      Ver as flores
    </Link>
  )
}

/** Foto que ocupa a abertura (capa ou arco). Sem ela, a flor grande, sem quadro. */
export function FotoDeAbertura({
  id,
  sizes,
  flor,
  tamanhoDaFlor,
  classeDaFlor,
}: {
  id: string | null
  sizes: string
  flor: LucideIcon
  tamanhoDaFlor: number
  classeDaFlor?: string
}) {
  const [quebrada, setQuebrada] = useState<string | null>(null)
  if (!id || id === quebrada) {
    return (
      <Icone de={flor} tamanho={tamanhoDaFlor} className={classes('text-contorno', classeDaFlor)} />
    )
  }
  return (
    <img
      src={urlFoto(id, 'grande')}
      srcSet={`${urlFoto(id, 'pequena')} 480w, ${urlFoto(id, 'grande')} 1200w`}
      sizes={sizes}
      alt=""
      width={1200}
      height={1200}
      fetchPriority="high"
      className="absolute inset-0 size-full object-cover"
      onError={() => setQuebrada(id)}
    />
  )
}

// Menos que os 50% reais no celular: 480 px já bastam ali, sem baixar a de 1.200 px.
const LARGURA_NA_REVISTA = '(min-width: 1180px) 568px, (min-width: 768px) 50vw, 40vw'

function CartaoDaLoja({
  produto,
  desencontrado,
  prioridade,
  previa,
}: {
  produto: ProdutoPublico
  desencontrado: boolean
  prioridade: boolean
  previa?: boolean
}) {
  const { id, nome, precoCentavos, fotoId, emFalta } = produto
  return (
    <LinkDaLoja
      previa={previa}
      para={`/p/${id}`}
      className={classes(
        'group relative flex flex-col',
        !desencontrado && 'overflow-hidden rounded-loja border border-linha bg-papel',
      )}
    >
      <Foto
        id={fotoId}
        alt={nome}
        tamanho={desencontrado && !previa ? 'grande' : 'pequena'}
        sizes={LARGURA_NA_REVISTA}
        prioridade={prioridade}
        apagada={emFalta}
        className={classes(
          desencontrado ? 'aspect-4/5 rounded-loja' : 'aspect-9/10',
          '[&_img]:transition-[scale] [&_img]:duration-500 [&_img]:ease-[cubic-bezier(.2,.7,.2,1)] group-hover:[&_img]:scale-104',
        )}
      />
      {emFalta && (
        <span className="absolute top-2.5 left-2.5">
          <Selo tom="claro">Em falta</Selo>
        </span>
      )}
      <span
        className={classes(
          'grid content-between gap-1.5 pt-3 pb-[15px]',
          desencontrado ? 'px-0.5 text-center' : 'flex-1 px-3.5',
        )}
      >
        <span className="font-titulo text-item text-balance wrap-anywhere">{nome}</span>
        <b className={emFalta ? 'text-suave' : 'text-preco'}>
          <Preco centavos={precoCentavos} />
        </b>
      </span>
    </LinkDaLoja>
  )
}

export function GradeDeProdutos({
  produtos,
  desencontrada = false,
  primeiros = 0,
  previa,
}: {
  produtos: readonly ProdutoPublico[]
  desencontrada?: boolean
  /** Quantos aparecem antes de rolar: esses carregam já. */
  primeiros?: number
  previa?: boolean
}) {
  return (
    <ul className={desencontrada ? gradeDesencontrada : gradeDeProdutos}>
      {produtos.map((produto, indice) => (
        <li key={produto.id} className="grid">
          <CartaoDaLoja
            produto={produto}
            desencontrado={desencontrada}
            prioridade={indice < primeiros}
            previa={previa}
          />
        </li>
      ))}
    </ul>
  )
}
