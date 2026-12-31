import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { sair } from '../api/acesso'
import type { Eu } from '../api/tipos'
import { avisar } from '../componentes/avisar'
import { Botao } from '../componentes/Botao'
import { Carregando, Esqueleto, LinhasCarregando } from '../componentes/Carregando'
import { classes, estiloDoBotao, estiloDoChip, fileiraDeChips } from '../componentes/estilos'
import { PularParaConteudo } from '../componentes/PularParaConteudo'
import { SemInternet } from '../componentes/SemInternet'
import { ErroTela } from '../componentes/Vazio'
import { ErroCarregamento } from '../sistema/ErroCarregamento'
import { RotaNaoEncontrada } from '../sistema/RotaNaoEncontrada'
import { useFocoNoTitulo } from '../util/foco'
import { trocarSessao, useEu } from '../gestao/sessao'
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

export function BotaoSair() {
  const cliente = useQueryClient()
  const saida = useMutation({
    mutationFn: sair,
    onSuccess: () => trocarSessao(cliente, null),
    // Sem resposta, a sessão continua aberta no servidor: dizer que saiu seria mentira.
    onError: () => avisar('Não deu para sair. Tente de novo.'),
  })
  return (
    <Botao
      variante="texto"
      className="min-w-11"
      ocupado={saida.isPending}
      textoOcupado="Saindo"
      onClick={() => saida.mutate()}
    >
      Sair
    </Botao>
  )
}

const ABAS = [
  { para: '/', nome: 'Produtos', ativa: (rota: string) => rota === '/' || rota.startsWith('/produtos') },
  { para: '/pedidos', nome: 'Pedidos', ativa: (rota: string) => rota === '/pedidos' },
  { para: '/link', nome: 'Meu link', ativa: (rota: string) => rota === '/link' },
]

/** No celular, duas linhas; ao rolar, ficam só as abas (top negativo da altura da primeira). */
function Topo({ eu }: { eu: Eu }) {
  const { pathname } = useLocation()
  const conta = pathname === '/conta'
  return (
    <header className="px-margem sticky -top-[52px] z-4 flex flex-wrap items-center gap-2 bg-faixa py-2 md:top-0 md:justify-between md:py-2.5">
      {/* Com a letra muito aumentada, o nome fica com a linha inteira. */}
      <p className="font-titulo flex-[1_1_5em] truncate text-[20px] md:hidden">{eu.loja?.nome}</p>
      <nav aria-label="Painel" className="order-1 w-full md:order-none md:w-auto">
        <div className={fileiraDeChips}>
          {ABAS.map(({ para, nome, ativa }) => (
            <Link
              key={para}
              to={para}
              className={estiloDoChip}
              aria-current={ativa(pathname) ? 'page' : undefined}
            >
              {nome}
            </Link>
          ))}
        </div>
      </nav>
      <div className="flex h-11 flex-none items-center gap-3 md:h-auto">
        <Link
          to="/conta"
          aria-current={conta ? 'page' : undefined}
          className={classes(estiloDoBotao('texto'), !conta && 'font-semibold!')}
        >
          Minha conta
        </Link>
        <BotaoSair />
      </div>
    </header>
  )
}

/** Só passa quem entrou e já trocou a senha provisória. */
export function Protegida() {
  const { data: eu, isError, refetch } = useEu()
  if (eu === null) return <Navigate to="/entrar" replace />
  if (eu?.trocarSenha) return <Navigate to="/trocar-senha" replace />
  if (!eu) {
    return (
      <main className="px-margem py-7">
        {isError ? (
          <ErroTela principal aoTentar={() => void refetch()} />
        ) : (
          <Carregando>
            <Esqueleto className="mb-6 h-9 w-52" />
            <LinhasCarregando />
          </Carregando>
        )}
      </main>
    )
  }
  return (
    <>
      <PularParaConteudo />
      <Topo eu={eu} />
      <SemInternet>Sem internet. Confira a conexão.</SemInternet>
      <main id="conteudo" className="px-margem pt-7 pb-[110px]">
        <Outlet />
      </main>
    </>
  )
}
