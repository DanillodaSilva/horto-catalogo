import { useQuery } from '@tanstack/react-query'
import { Navigate, Outlet } from 'react-router'
import { Carregando, Esqueleto, LinhasCarregando } from '../componentes/Carregando'
import { ErroTela } from '../componentes/Vazio'
import { type ItemDoMenu, Moldura } from '../gestao/Moldura'
import { useEu } from '../gestao/sessao'
import { ErroCarregamento } from '../sistema/ErroCarregamento'
import { RotaNaoEncontrada } from '../sistema/RotaNaoEncontrada'
import { useFocoNoTitulo } from '../util/foco'
import { AvisosDePedido } from './avisos/AvisosDePedido'
import { consultaDaAgenda } from './consultas'
import { useTituloDoPainel } from './useTituloDoPainel'

/** Envolve todas as rotas. */
export function Raiz() {
  useFocoNoTitulo()
  return <Outlet />
}

/** Uma tela quebrou ao desenhar. */
export function Quebrou() {
  return <ErroCarregamento />
}

export function NaoEncontrada() {
  useTituloDoPainel('Página não encontrada')
  return <RotaNaoEncontrada />
}

function ComMenu({ nome }: { nome: string }) {
  const { data: agenda } = useQuery(consultaDaAgenda)
  const itens: ItemDoMenu[] = [
    {
      para: '/',
      nome: 'Pedidos',
      ativo: (rota) => rota === '/' || rota === '/pedidos',
      contador: { valor: agenda?.esperando ?? 0, legenda: 'esperando resposta' },
    },
    { para: '/produtos', nome: 'Produtos', ativo: (rota) => rota.startsWith('/produtos') },
    { para: '/assinaturas', nome: 'Assinaturas', ativo: (rota) => rota === '/assinaturas' },
    { para: '/link', nome: 'Meu link', ativo: (rota) => rota === '/link' },
    { para: '/conta', nome: 'Conta', ativo: (rota) => rota === '/conta' },
  ]
  return (
    <AvisosDePedido>
      {(pecas) => (
        <Moldura nome={nome} rotulo="Painel" itens={itens} sairSoNaColuna {...pecas}>
          <Outlet />
        </Moldura>
      )}
    </AvisosDePedido>
  )
}

/** Só passa quem entrou e já trocou a senha provisória. */
export function Protegida() {
  const { data: eu, isError, refetch } = useEu()
  if (eu === null) return <Navigate to="/entrar" replace />
  if (eu?.trocarSenha) return <Navigate to="/trocar-senha" replace />
  // Outro horto na mesma aba: nada dos avisos do anterior continua.
  if (eu) return <ComMenu key={eu.email} nome={eu.loja?.nome ?? ''} />
  return (
    <main className="px-margem py-9">
      {isError ? (
        <ErroTela principal aoTentar={() => void refetch()} />
      ) : (
        <Carregando>
          <Esqueleto className="mb-6 h-[240px] rounded-[30px]" />
          <LinhasCarregando />
        </Carregando>
      )}
    </main>
  )
}
