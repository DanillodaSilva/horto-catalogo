import type { RouteObject } from 'react-router'
import { NaoEncontrada, Protegida, Quebrou, Raiz } from './Estrutura'
import { DadosDoHorto } from './telas/DadosDoHorto'
import { Entrar } from './telas/Entrar'
import { HortoCriado } from './telas/HortoCriado'
import { Hortos } from './telas/Hortos'
import { NovoHorto } from './telas/NovoHorto'
import { VisualDoHorto } from './telas/VisualDoHorto'

export const rotas: RouteObject[] = [
  {
    Component: Raiz,
    ErrorBoundary: Quebrou,
    children: [
      { path: '/entrar', Component: Entrar },
      {
        Component: Protegida,
        children: [
          { path: '/', Component: Hortos },
          { path: '/hortos/novo', Component: NovoHorto },
          { path: '/hortos/:id/criado', Component: HortoCriado },
          { path: '/hortos/:id/visual', Component: VisualDoHorto },
          { path: '/hortos/:id/dados', Component: DadosDoHorto },
        ],
      },
      { path: '*', Component: NaoEncontrada },
    ],
  },
]
