import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { Carregando, Esqueleto } from '../componentes/Carregando'
import { ErroTela } from '../componentes/Vazio'
import { type ItemDoMenu, Moldura } from '../gestao/Moldura'
import { useEu } from '../gestao/sessao'
import { ErroCarregamento } from '../sistema/ErroCarregamento'
import { RotaNaoEncontrada } from '../sistema/RotaNaoEncontrada'
import { useFocoNoTitulo } from '../util/foco'
import { consultaDosHortos } from './consultas'
import { esquecerSenhas } from './senhaNova'
import { useTituloDoAdmin } from './useTituloDoAdmin'

/** Envolve todas as rotas. */
export function Raiz() {
  const cliente = useQueryClient()
  const { pathname } = useLocation()
  useFocoNoTitulo()
  useEffect(() => esquecerSenhas(cliente, pathname), [cliente, pathname])
  return <Outlet />
}

/** Uma tela quebrou ao desenhar. */
export function Quebrou() {
  return <ErroCarregamento />
}

export function NaoEncontrada() {
  useTituloDoAdmin('Página não encontrada')
  return <RotaNaoEncontrada />
}

function ComMenu() {
  const { data } = useQuery(consultaDosHortos)
  const itens: ItemDoMenu[] = [
    {
      para: '/',
      nome: 'Hortos',
      ativo: (rota) => rota !== '/hortos/novo',
      contador: { valor: data?.hortos.length ?? 0, legenda: 'cadastrados' },
    },
    { para: '/hortos/novo', nome: 'Novo horto', ativo: (rota) => rota === '/hortos/novo' },
  ]
  return (
    <Moldura nome="Seus hortos" rotulo="Administração" itens={itens}>
      <Outlet />
    </Moldura>
  )
}

/** Só passa quem entrou. */
export function Protegida() {
  const { data: eu, isError, refetch } = useEu()
  if (eu === null) return <Navigate to="/entrar" replace />
  if (eu) return <ComMenu />
  return (
    <main className="px-margem py-9">
      {isError ? (
        <ErroTela principal aoTentar={() => void refetch()} />
      ) : (
        <Carregando>
          <Esqueleto className="mb-6 h-12 w-72 max-w-full" />
          <Esqueleto className="h-60 rounded-[28px]" />
        </Carregando>
      )}
    </main>
  )
}
