import type { RouteObject } from 'react-router'
import { NaoEncontrada, Protegida, Quebrou, Raiz } from './Estrutura'
import { Conta } from './telas/Conta'
import { Entrar } from './telas/Entrar'
import { MeuLink } from './telas/MeuLink'
import { Pedidos } from './telas/Pedidos'
import { EditarProduto, NovoProduto } from './telas/Produto'
import { Produtos } from './telas/Produtos'
import { TrocarSenha } from './telas/TrocarSenha'

export const rotas: RouteObject[] = [
  {
    Component: Raiz,
    ErrorBoundary: Quebrou,
    children: [
      { path: '/entrar', Component: Entrar },
      { path: '/trocar-senha', Component: TrocarSenha },
      {
        Component: Protegida,
        children: [
          { path: '/', Component: Produtos },
          { path: '/produtos/novo', Component: NovoProduto },
          { path: '/produtos/:id', Component: EditarProduto },
          { path: '/pedidos', Component: Pedidos },
          { path: '/link', Component: MeuLink },
          { path: '/conta', Component: Conta },
        ],
      },
      { path: '*', Component: NaoEncontrada },
    ],
  },
]
