import type { CSSProperties } from 'react'
import { variaveisDoTema, type VisualDoTema } from '../tema/tema'

/** As do tema no `style` do React, que só aceita `colorScheme`. */
export function estiloDoTema(visual: VisualDoTema): CSSProperties {
  const { 'color-scheme': colorScheme, ...variaveis } = variaveisDoTema(visual)
  return { ...variaveis, colorScheme }
}
