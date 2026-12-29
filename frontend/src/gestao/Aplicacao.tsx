import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { DataRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Avisos } from '../componentes/Avisos'

export function Aplicacao({ cliente, roteador }: { cliente: QueryClient; roteador: DataRouter }) {
  return (
    <QueryClientProvider client={cliente}>
      <RouterProvider router={roteador} />
      <Avisos />
    </QueryClientProvider>
  )
}
