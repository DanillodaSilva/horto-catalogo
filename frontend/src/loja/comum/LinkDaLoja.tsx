import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useLoja } from './useLoja'

/** Link do site. Na prévia da administração é só texto: o endereço lá é outro. */
export function LinkDaLoja({
  para,
  className,
  aoTocar,
  children,
}: {
  para: string
  className?: string
  aoTocar?(): void
  children: ReactNode
}) {
  const { previa } = useLoja()
  if (previa) return <span className={className}>{children}</span>
  return (
    <Link to={para} className={className} onClick={aoTocar}>
      {children}
    </Link>
  )
}
