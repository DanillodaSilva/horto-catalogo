import { Check, Info } from 'lucide-react'
import type { ComponentProps } from 'react'
import { classes } from './estilos'
import { Icone } from './Icone'

const TONS = {
  bom: 'bg-faixa text-texto',
  atencao: 'bg-[color-mix(in_srgb,var(--contorno)_24%,var(--papel))] text-texto',
  erro: 'bg-erro-claro text-erro',
}

interface Props extends ComponentProps<'div'> {
  tom: keyof typeof TONS
}

/** Fica na página, ao contrário do aviso rápido (avisar). Para focar: ref e tabIndex={-1}. */
export function Aviso({ tom, className, children, ...resto }: Props) {
  return (
    <div
      role={tom === 'erro' ? 'alert' : 'status'}
      className={classes(
        'flex w-full items-start gap-2.5 rounded-loja px-4 py-3.5',
        TONS[tom],
        className,
      )}
      {...resto}
    >
      <Icone de={tom === 'bom' ? Check : Info} className="mt-px" />
      <div className="grid flex-1 justify-items-start gap-2 wrap-anywhere">{children}</div>
    </div>
  )
}
