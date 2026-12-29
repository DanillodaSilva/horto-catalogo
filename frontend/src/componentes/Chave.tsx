import type { ComponentProps } from 'react'
import { classes } from './estilos'

interface Props extends Omit<ComponentProps<'button'>, 'onChange' | 'children'> {
  ligada: boolean
  aoMudar: (ligada: boolean) => void
}

/** Nome por aria-label, ou por <label htmlFor> com o id passado aqui. */
export function Chave({ ligada, aoMudar, className, ...resto }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligada}
      className={classes(
        'grid h-11 w-[52px] flex-none items-center rounded-full disabled:opacity-60',
        className,
      )}
      onClick={() => aoMudar(!ligada)}
      {...resto}
    >
      <span
        className={classes(
          'flex h-8 items-center rounded-full border px-[3px] transition-colors duration-150',
          ligada ? 'border-preco bg-preco' : 'border-contorno bg-linha',
        )}
      >
        <span
          className={classes(
            'size-6 rounded-full bg-papel transition-transform duration-150',
            ligada && 'translate-x-5',
          )}
        />
      </span>
    </button>
  )
}
