import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { classes, estiloDoBotao } from './estilos'
import { Icone } from './Icone'

/** Link com seta, acima do h1. */
export function Voltar({ para, children }: { para: string; children: ReactNode }) {
  return (
    <Link to={para} className={classes(estiloDoBotao('texto'), 'justify-self-start')}>
      <Icone de={ChevronLeft} />
      {children}
    </Link>
  )
}
