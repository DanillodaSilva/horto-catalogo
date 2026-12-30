import { type CSSProperties, type ReactNode, useEffect } from 'react'
import { carregarLetra } from '../tema/letras'
import { variaveisDoTema, type VisualDoTema } from '../tema/tema'
import { classes } from './estilos'

/** Tema de uma loja só neste pedaço: prévia do editor, cartões do admin e exemplo do perfil. */
export function Tema({
  visual,
  className,
  children,
}: {
  visual: VisualDoTema
  className?: string
  children: ReactNode
}) {
  useEffect(() => void carregarLetra(visual.letra), [visual.letra])
  return (
    <div className={classes('tema', className)} style={variaveisDoTema(visual) as CSSProperties}>
      {children}
    </div>
  )
}
