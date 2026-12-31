import type { RouteObject } from 'react-router'
import { NaoEncontrada, Protegida, Quebrou, Raiz } from './Estrutura'
import { Assinaturas } from './telas/Assinaturas'
import { Conta } from './telas/Conta'
import { Entrar } from './telas/Entrar'
import { MeuLink } from './telas/MeuLink'
import { Pedidos } from './telas/Pedidos'
import { EditarProduto, NovoProduto } from './telas/Produto'
import { Produtos } from './telas/Produtos'
import { TodosOsPedidos } from './telas/TodosOsPedidos'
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
          { path: '/', Component: Pedidos },
          { path: '/pedidos', Component: TodosOsPedidos },
          { path: '/produtos', Component: Produtos },
          { path: '/produtos/novo', Component: NovoProduto },
          { path: '/produtos/:id', Component: EditarProduto },
          { path: '/assinaturas', Component: Assinaturas },
          { path: '/link', Component: MeuLink },
          { path: '/conta', Component: Conta },
        ],
      },
      { path: '*', Component: NaoEncontrada },
    ],
  },
]
