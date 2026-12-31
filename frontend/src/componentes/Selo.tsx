import type { ReactNode } from 'react'
import { classes } from './estilos'

const TONS = {
  normal: 'bg-faixa text-preco',
  enviado: 'bg-selo-enviado text-texto',
  ruim: 'bg-erro-claro text-erro',
  /** Sobre foto. */
  claro: 'bg-papel text-texto',
}

export function Selo({
  tom = 'normal',
  children,
}: {
  tom?: keyof typeof TONS
  children: ReactNode
}) {
  return (
    <span
      className={classes(
        'inline-block justify-self-start rounded-full px-3 py-[3px] text-mini font-semibold',
        TONS[tom],
      )}
    >
      {children}
    </span>
  )
}
