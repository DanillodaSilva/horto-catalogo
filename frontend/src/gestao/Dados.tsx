import type { ReactNode } from 'react'
import { Aviso } from '../componentes/Aviso'
import { Carregando, LinhasCarregando } from '../componentes/Carregando'
import { ErroTela } from '../componentes/Vazio'

/** Carregando, erro com "Tentar de novo" e dados. Falha ao atualizar não apaga o que já apareceu. */
export function Dados<T>({
  consulta,
  esqueleto = <LinhasCarregando />,
  children,
}: {
  consulta: { data: T | undefined; isError: boolean; refetch: () => unknown }
  esqueleto?: ReactNode
  children: (dados: T) => ReactNode
}) {
  const { data, isError, refetch } = consulta
  if (data === undefined) {
    return isError ? (
      <ErroTela aoTentar={() => void refetch()} />
    ) : (
      <Carregando>{esqueleto}</Carregando>
    )
  }
  return (
    <>
      {/* Sem internet, o aviso abaixo do topo já conta. */}
      {isError && navigator.onLine && (
        <Aviso tom="erro" className="mt-3">
          Não deu para carregar. Confira sua internet e tente de novo.
        </Aviso>
      )}
      {children(data)}
    </>
  )
}
