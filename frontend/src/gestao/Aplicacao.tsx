import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useLayoutEffect } from 'react'
import type { DataRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Avisos } from '../componentes/Avisos'
import './gestao.css'

export function Aplicacao({ cliente, roteador }: { cliente: QueryClient; roteador: DataRouter }) {
  // Na raiz, para valer também nos diálogos, que ficam fora desta árvore.
  useLayoutEffect(() => {
    document.documentElement.classList.add('gestao')
    return () => document.documentElement.classList.remove('gestao')
  }, [])
  return (
    <QueryClientProvider client={cliente}>
      <RouterProvider router={roteador} />
      <Avisos />
    </QueryClientProvider>
  )
}
