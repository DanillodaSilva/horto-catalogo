import type { Modelo } from '../../api/tipos'
import type { DefinicaoDoEstilo } from '../comum/contrato'

type Carregar = () => Promise<{ default: DefinicaoDoEstilo }>

/** Um pedaço por estilo: a loja baixa só o dela. */
export const REGISTRO: Record<Modelo, Carregar> = {
  PETALA: () => import('./petala/index'),
  MATA: () => import('./mata/index'),
  CORES: () => import('./cores/index'),
  TRACO: () => import('./traco/index'),
  NOITE: () => import('./noite/index'),
  RODA: () => import('./roda/index'),
}
