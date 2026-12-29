import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ErroApi } from '../api/cliente'
import type { HortoDetalhe } from '../api/tipos'
import { Esqueleto } from '../componentes/Carregando'
import { estiloDoBotao } from '../componentes/estilos'
import { Vazio } from '../componentes/Vazio'
import { useHorto } from './consultas'
import { Dados } from '../gestao/Dados'

/** Busca o horto da rota: carregando, não existe, erro e a tela. */
export function ComHorto({
  id,
  parado,
  children,
}: {
  id: number
  parado?: boolean
  children: (horto: HortoDetalhe) => ReactNode
}) {
  const consulta = useHorto(id, parado)
  const { error } = consulta
  if (Number.isNaN(id) || (error instanceof ErroApi && error.status === 404)) {
    return (
      <Vazio principal titulo="Este horto não existe">
        <Link to="/" className={estiloDoBotao()}>
          Meus hortos
        </Link>
      </Vazio>
    )
  }
  return (
    <Dados
      consulta={consulta}
      esqueleto={
        <div className="mt-12 grid gap-5">
          <Esqueleto className="h-9 w-64 max-w-full" />
          <Esqueleto className="h-[300px]" />
        </div>
      }
    >
      {children}
    </Dados>
  )
}
