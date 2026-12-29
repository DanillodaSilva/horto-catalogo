import { Link } from 'react-router'
import type { ProdutoPublico } from '../api/tipos'
import { formatarPreco } from '../util/preco'
import { classes } from './estilos'
import { Foto } from './Foto'
import { Selo } from './Selo'

/** O cartão inteiro é um link para a página do produto. */
export function CartaoDeProduto({
  produto,
  desencontrado = false,
  prioridade,
}: {
  produto: ProdutoPublico
  /** Modelo Revista: sem fundo nem borda, foto 4:5, texto no centro. */
  desencontrado?: boolean
  prioridade?: boolean
}) {
  const { id, nome, precoCentavos, fotoId, emFalta } = produto
  return (
    <Link
      to={`/p/${id}`}
      className={classes(
        'group relative flex flex-col',
        !desencontrado && 'overflow-hidden rounded-loja border border-linha bg-papel',
      )}
    >
      <Foto
        id={fotoId}
        alt={nome}
        tamanho="pequena"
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
        <span className="font-titulo text-item wrap-anywhere">{nome}</span>
        <b className={emFalta ? 'text-suave' : 'text-preco'}>{formatarPreco(precoCentavos)}</b>
      </span>
    </Link>
  )
}
