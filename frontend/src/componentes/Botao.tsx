import type { LucideIcon } from 'lucide-react'
import { LoaderCircle } from 'lucide-react'
import type { ComponentProps, MouseEvent } from 'react'
import { classes, estiloDoBotao, type VarianteDoBotao } from './estilos'
import { Icone } from './Icone'

interface Props extends ComponentProps<'button'> {
  variante?: VarianteDoBotao
  icone?: LucideIcon
  ocupado?: boolean
  /** No gerúndio: "Salvando". */
  textoOcupado?: string
}

const MIOLO = 'col-start-1 row-start-1 inline-flex items-center justify-center gap-[9px]'

export function Botao({
  variante = 'cheio',
  icone,
  ocupado = false,
  textoOcupado = 'Aguarde',
  type = 'button',
  className,
  children,
  onClick,
  ...resto
}: Props) {
  // Ocupado não usa disabled, que tiraria o foco. preventDefault segura também o Enter no campo.
  function aoClicar(evento: MouseEvent<HTMLButtonElement>) {
    if (ocupado) evento.preventDefault()
    else onClick?.(evento)
  }

  return (
    <button
      type={type}
      className={classes(estiloDoBotao(variante), className)}
      aria-busy={ocupado || undefined}
      aria-disabled={ocupado || undefined}
      onClick={aoClicar}
      {...resto}
    >
      {/* Os dois textos ocupam o mesmo lugar: a largura não muda ao ficar ocupado. */}
      <span className="grid">
        <span className={classes(MIOLO, ocupado && 'invisible')} aria-hidden={ocupado || undefined}>
          {icone && <Icone de={icone} />}
          {children}
        </span>
        {ocupado && (
          <span className={classes(MIOLO, 'whitespace-nowrap')}>
            <Icone de={LoaderCircle} className="animate-spin" />
            {textoOcupado}
          </span>
        )}
      </span>
    </button>
  )
}
