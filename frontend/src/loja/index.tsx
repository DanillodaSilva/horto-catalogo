import { QueryClientProvider, queryOptions, useQuery } from '@tanstack/react-query'
import { useLayoutEffect } from 'react'
import { BrowserRouter } from 'react-router'
import { chaves } from '../api/chaves'
import { ErroApi, ErroSemInternet } from '../api/cliente'
import { criarClienteDeConsultas } from '../api/consultas'
import { buscarLoja } from '../api/publico'
import { ErroTela } from '../componentes/Vazio'
import NaoEncontrada from '../sistema/NaoEncontrada'
import Pausada from '../sistema/Pausada'
import { TelaCentral } from '../sistema/TelaCentral'
import { limparTema } from '../tema/neutro'
import { aplicarTema } from '../tema/tema'
import { carregarEstilo, useEstilo } from './comum/useEstilo'
import { Site } from './Site'
import { marcarMovimento } from './vivo/modoLeve'

marcarMovimento()

function codigoDe(erro: unknown) {
  return erro instanceof ErroApi ? erro.codigo : null
}

/** Com as cores da gestão: a loja pausada ou desconhecida não mostra as de ninguém. */
function PaginaDoSistema({ pausada }: { pausada: boolean }) {
  useLayoutEffect(() => limparTema(document.documentElement), [])
  return pausada ? <Pausada /> : <NaoEncontrada />
}

function AbrindoALoja() {
  return (
    <div className="esqueleto-da-loja" aria-busy="true">
      <span className="sr-only" role="status">
        Carregando
      </span>
      <div className="bloco topo-vazio" />
      <div className="bloco inicio-vazio" />
      <div className="grade-vazia">
        <div className="bloco" />
        <div className="bloco" />
        <div className="bloco" />
        <div className="bloco" />
      </div>
    </div>
  )
}

async function buscar() {
  const loja = await buscarLoja()
  // Sem esperar o React: estilo e letra descem enquanto a página ainda se monta.
  void carregarEstilo(loja.visual.modelo)
  // Antes de montar: aplicada depois, a letra faria a página inteira ser calculada duas vezes.
  aplicarTema(document.documentElement, loja.visual)
  return loja
}

const CONSULTA = queryOptions({
  queryKey: chaves.loja,
  queryFn: buscar,
  // A que veio adiantada ainda vale quando a página se monta.
  staleTime: 30_000,
  // Pausada também é 503, mas não adianta insistir.
  retry: (falhas, erro) =>
    falhas < 1 &&
    codigoDe(erro) !== 'LOJA_INDISPONIVEL' &&
    !(erro instanceof ErroApi && erro.status < 500),
})
const consultas = criarClienteDeConsultas()
// Já, sem esperar o React se montar: ganha uma ida ao servidor no estilo e na letra.
void consultas.prefetchQuery(CONSULTA)

function Loja() {
  const { data: loja, error, isFetching, refetch } = useQuery(CONSULTA)
  const estilo = useEstilo(loja?.visual.modelo)

  const codigo = codigoDe(error)
  if (codigo === 'LOJA_INDISPONIVEL') return <PaginaDoSistema pausada />
  // Com a loja já na tela, uma falha ao atualizar não apaga nada.
  if (loja && estilo) {
    return <Site loja={loja} estilo={estilo} semConexao={error instanceof ErroSemInternet} />
  }
  if (loja) return <AbrindoALoja />
  if (codigo === 'NAO_ENCONTRADO') return <PaginaDoSistema pausada={false} />
  if (error) {
    return (
      <TelaCentral>
        <ErroTela
          principal
          titulo="Não deu para abrir a loja"
          ocupado={isFetching}
          aoTentar={() => void refetch()}
        />
      </TelaCentral>
    )
  }
  return <AbrindoALoja />
}

/** O site do horto. main.tsx carrega com import(). */
export default function LojaComRotas() {
  return (
    <QueryClientProvider client={consultas}>
      <BrowserRouter>
        <Loja />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
