import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { sair } from '../api/acesso'
import { avisar } from '../componentes/avisar'
import { Botao } from '../componentes/Botao'
import { Carregando, Esqueleto } from '../componentes/Carregando'
import { PularParaConteudo } from '../componentes/PularParaConteudo'
import { SemInternet } from '../componentes/SemInternet'
import { ErroTela } from '../componentes/Vazio'
import { ErroCarregamento } from '../sistema/ErroCarregamento'
import { RotaNaoEncontrada } from '../sistema/RotaNaoEncontrada'
import { useFocoNoTitulo } from '../util/foco'
import { esquecerSenhas } from './senhaNova'
import { trocarSessao, useEu } from '../gestao/sessao'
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

function BotaoSair() {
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

/** Só passa quem entrou. Topo de 62 de altura: a prévia do editor gruda logo abaixo dele. */
export function Protegida() {
  const { data: eu, isError, refetch } = useEu()
  if (eu === null) return <Navigate to="/entrar" replace />
  if (!eu) {
    return (
      <main className="px-margem py-7">
        {isError ? (
          <ErroTela principal aoTentar={() => void refetch()} />
        ) : (
          <Carregando>
            <Esqueleto className="mb-6 h-9 w-52" />
            <Esqueleto className="h-60" />
          </Carregando>
        )}
      </main>
    )
  }
  return (
    <>
      <PularParaConteudo />
      <header className="px-margem sticky top-0 z-4 flex min-h-[62px] items-center justify-between gap-3 bg-faixa py-[7px]">
        <Link to="/" className="font-titulo flex min-h-11 items-center text-[23px] leading-[1.15]">
          Administração geral
        </Link>
        <BotaoSair />
      </header>
      <SemInternet>Sem internet. Confira a conexão.</SemInternet>
      <main id="conteudo" className="px-margem pt-7 pb-[110px]">
        <Outlet />
      </main>
    </>
  )
}
