import type { LucideIcon } from 'lucide-react'
import { classes } from './estilos'

/** 22 px, traço 1,6, na cor do texto. Sempre decorativo: o nome vai no texto ou no aria-label. */
export function Icone({
  de: Desenho,
  tamanho = 22,
  className,
}: {
  de: LucideIcon
  tamanho?: number
  className?: string
}) {
  return (
    <Desenho
      size={tamanho}
      strokeWidth={1.6}
      className={classes('flex-none', className)}
      aria-hidden="true"
    />
  )
}
