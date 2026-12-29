import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { ShoppingBag } from 'lucide-react'
import { useLayoutEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router'
import { chaves } from '../api/chaves'
import { ErroApi, ErroSemInternet } from '../api/cliente'
import { criarClienteDeConsultas } from '../api/consultas'
import { buscarLoja } from '../api/publico'
import type { LojaPublica } from '../api/tipos'
import { Aviso } from '../componentes/Aviso'
import { Avisos } from '../componentes/Avisos'
import { BarraFixa } from '../componentes/BarraFixa'
import { Carregando, GradeCarregando } from '../componentes/Carregando'
import { classes, estiloDoBotao } from '../componentes/estilos'
import { Icone } from '../componentes/Icone'
import { PularParaConteudo } from '../componentes/PularParaConteudo'
import { SemInternet } from '../componentes/SemInternet'
import { ErroTela, Vazio } from '../componentes/Vazio'
import NaoEncontrada from '../sistema/NaoEncontrada'
import Pausada from '../sistema/Pausada'
import { TelaCentral } from '../sistema/TelaCentral'
import { TEMA_PADRAO } from '../tema/combinacoes'
import { aplicarTema } from '../tema/tema'
import { useFocoNoTitulo } from '../util/foco'
import { formatarPreco } from '../util/preco'
import { useTitulo } from '../util/titulo'
import { type Filtro, paraPagina, SEM_FILTRO } from './filtro'
import { useItens } from './guardado'
import { conferir } from './lista'
import { PaginaLista } from './PaginaLista'
import { Rodape, Topo } from './Moldura'
import { PaginaInicial } from './PaginaInicial'
import { VerAsFlores } from './partes'
import { PaginaPrivacidade } from './PaginaPrivacidade'
import { PaginaDoProduto } from './PaginaProduto'
import { PaginaPronto } from './PaginaPronto'

/** Telas sem a barra da lista embaixo. */
const SEM_BARRA = ['/lista', '/pronto', '/privacidade']

function codigoDe(erro: unknown) {
  return erro instanceof ErroApi ? erro.codigo : null
}

/** Com Jardim: a loja pausada ou desconhecida não mostra as cores de ninguém. */
function PaginaDoSistema({ pausada }: { pausada: boolean }) {
  useLayoutEffect(() => aplicarTema(document.documentElement, TEMA_PADRAO), [])
  return pausada ? <Pausada /> : <NaoEncontrada />
}

function AbrindoALoja() {
  return (
    <Carregando>
      <div className="h-[62px] bg-linha" />
      <div className="mt-3 h-[330px] bg-linha" />
      <div className="px-margem py-7">
        <GradeCarregando />
      </div>
    </Carregando>
  )
}

function Inicio({
  loja,
  filtro,
  aoFiltrar,
}: {
  loja: LojaPublica
  filtro: Filtro
  aoFiltrar: (filtro: Filtro) => void
}) {
  useTitulo(loja.nome)
  return <PaginaInicial loja={paraPagina(loja)} filtro={filtro} aoFiltrar={aoFiltrar} />
}

function RotaInexistente({ loja }: { loja: LojaPublica }) {
  useTitulo('Página não encontrada', loja.nome)
  return (
    <section className="px-margem pt-7 pb-[110px]">
      <Vazio
        principal
        titulo="Página não encontrada"
        texto="O endereço pode ter mudado. As flores continuam na loja."
      >
        <VerAsFlores />
      </Vazio>
    </section>
  )
}

function Site({ loja, semConexao }: { loja: LojaPublica; semConexao: boolean }) {
  const { pathname } = useLocation()
  // Aqui em cima para a busca continuar igual ao voltar de um produto.
  const [filtro, setFiltro] = useState(SEM_FILTRO)
  const { unidades, totalCentavos } = conferir(useItens(), loja.produtos)
  const { visual } = loja

  useLayoutEffect(() => aplicarTema(document.documentElement, visual), [visual])

  return (
    <>
      <PularParaConteudo />
      <div className="@container">
        <Topo loja={loja} unidades={unidades} />
        {semConexao ? (
          <div className="px-margem pt-3">
            <Aviso tom="erro">Sem internet. Sua lista está guardada.</Aviso>
          </div>
        ) : (
          <SemInternet>Sem internet. Sua lista está guardada.</SemInternet>
        )}
        <main id="conteudo" className="min-h-[70vh]">
          <Routes>
            <Route
              index
              element={<Inicio loja={loja} filtro={filtro} aoFiltrar={setFiltro} />}
            />
            <Route path="/p/:id" element={<PaginaDoProduto loja={loja} />} />
            <Route path="/lista" element={<PaginaLista loja={loja} />} />
            <Route path="/pronto" element={<PaginaPronto loja={loja} />} />
            <Route path="/privacidade" element={<PaginaPrivacidade loja={loja} />} />
            <Route path="*" element={<RotaInexistente loja={loja} />} />
          </Routes>
        </main>
        <Rodape loja={paraPagina(loja)} />
      </div>
      {unidades > 0 && !SEM_BARRA.includes(pathname.replace(/\/$/, '')) && (
        <BarraFixa>
          <Link to="/lista" className={classes(estiloDoBotao(), 'w-full')}>
            <Icone de={ShoppingBag} />
            Ver lista ({unidades}) {formatarPreco(totalCentavos)}
          </Link>
        </BarraFixa>
      )}
    </>
  )
}

function Loja() {
  useFocoNoTitulo()
  const { data: loja, error, isFetching, refetch } = useQuery({
    queryKey: chaves.loja,
    queryFn: buscarLoja,
    // Pausada também é 503, mas não adianta insistir.
    retry: (falhas, erro) =>
      falhas < 1 &&
      codigoDe(erro) !== 'LOJA_INDISPONIVEL' &&
      !(erro instanceof ErroApi && erro.status < 500),
  })

  const codigo = codigoDe(error)
  if (codigo === 'LOJA_INDISPONIVEL') return <PaginaDoSistema pausada />
  // Com a loja já na tela, uma falha ao atualizar não apaga nada.
  if (loja) return <Site loja={loja} semConexao={error instanceof ErroSemInternet} />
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

const consultas = criarClienteDeConsultas()

/** O site do horto. main.tsx carrega com import(). */
export default function LojaComRotas() {
  return (
    <QueryClientProvider client={consultas}>
      <BrowserRouter>
        <Loja />
      </BrowserRouter>
      <Avisos />
    </QueryClientProvider>
  )
}
