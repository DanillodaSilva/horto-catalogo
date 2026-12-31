import type { ReactNode } from 'react'
import { classes } from './estilos'

const TONS = {
  normal: 'bg-faixa text-texto-faixa',
  enviado: 'bg-sol text-texto',
  ruim: 'bg-rosa text-texto-rosa',
  neutro: 'bg-[#ece8dc] text-texto',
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
        'inline-block justify-self-start rounded-full px-4 py-1.5 text-mini font-bold',
        TONS[tom],
      )}
    >
      {children}
    </span>
  )
}
