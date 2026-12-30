import type { ComponentProps, PointerEvent, ReactNode } from 'react'
import { classes } from '../../componentes/estilos'

type Variante = 'cheio' | 'contorno'

/** O círculo do mouse cresce de onde o ponteiro entrou. */
function mirar(evento: PointerEvent<HTMLElement>) {
  if (evento.pointerType !== 'mouse') return
  const { x, y } = evento.currentTarget.getBoundingClientRect()
  const bolha = evento.currentTarget.querySelector<HTMLElement>('.bolha')
  if (bolha) bolha.style.translate = `${evento.clientX - x}px ${evento.clientY - y}px`
}

function Miolo({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="bolha" aria-hidden="true" />
      <span className="miolo-do-botao">{children}</span>
    </>
  )
}

export function BotaoDaLoja({
  variante = 'cheio',
  className,
  children,
  type = 'button',
  ...resto
}: ComponentProps<'button'> & { variante?: Variante }) {
  return (
    <button
      type={type}
      className={classes('botao', variante === 'contorno' && 'contorno', className)}
      onPointerEnter={mirar}
      {...resto}
    >
      <Miolo>{children}</Miolo>
    </button>
  )
}

/** Vai a uma seção da mesma página. */
export function LinkDaSecao({
  variante = 'cheio',
  alvo,
  className,
  children,
}: {
  variante?: Variante
  /** Id da seção. */
  alvo: string
  className?: string
  children: ReactNode
}) {
  return (
    <a
      href={`#${alvo}`}
      className={classes('botao', variante === 'contorno' && 'contorno', className)}
      onPointerEnter={mirar}
    >
      <Miolo>{children}</Miolo>
    </a>
  )
}
