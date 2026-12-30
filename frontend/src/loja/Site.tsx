import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import type { LojaPublica } from '../api/tipos'
import { aplicarTema } from '../tema/tema'
import { useFocoNoTitulo } from '../util/foco'
import { useTitulo } from '../util/titulo'
import { linkDoWhatsapp } from '../util/whatsapp'
import { valorDoClube } from './clube/calculo'
import { AvisoDaLoja } from './comum/AvisoDaLoja'
import { avisarNaLoja } from './comum/avisarNaLoja'
import type { DefinicaoDoEstilo } from './comum/contrato'
import { JanelaDoProduto } from './comum/JanelaDoProduto'
import { MolduraDaLoja } from './comum/MolduraDaLoja'
import { PaginaInexistente, PaginaPrivacidade } from './comum/paginas'
import { SemInternet } from './comum/SemInternet'
import { acabouDeFechar, marcarFechamento } from './comum/toqueDuplo'
import { type AcoesDaLoja, ContextoDaLoja, type ValorDaLoja } from './comum/useLoja'
import { acertarFavoritas } from './favoritas/favoritas'
import { Favoritas } from './favoritas/JanelaDasFavoritas'
import { paraPagina } from './filtro'
import { acertarComALoja, colocarNaSacola, escolherClube, usePedidoFeito } from './sacola/estado'
import { Sacola } from './sacola/Sacola'
import { usePronta } from './usePronta'
import { Abertura } from './vivo/Abertura'
import { CenaDeCompra } from './vivo/CenaDeCompra'
import { useMovimento } from './vivo/modoLeve'
import { usePetalas } from './vivo/usePetalas'
import { pararVoo, vooAteSacola } from './vivo/vooAteSacola'

type Chuva = AcoesDaLoja['chuva']
/** Só quem abriu a janela por dentro do site tem para onde voltar. */
const DENTRO = { state: { dentro: true } }
const ESTOURO_DA_SACOLA = 26

type Rota =
  | { tela: 'inicio' | 'sacola' | 'pronto' | 'privacidade' | 'inexistente' }
  | { tela: 'produto'; id: number; antiga: boolean }

function lerRota(pathname: string): Rota {
  const caminho = pathname.replace(/\/+$/, '')
  if (caminho === '') return { tela: 'inicio' }
  if (caminho === '/lista') return { tela: 'sacola' }
  if (caminho === '/pronto') return { tela: 'pronto' }
  if (caminho === '/privacidade') return { tela: 'privacidade' }
  const produto = /^\/(p|produto)\/(\d{1,15})$/.exec(caminho)
  if (!produto) return { tela: 'inexistente' }
  return { tela: 'produto', id: Number(produto[2]), antiga: produto[1] === 'produto' }
}

const TEXTOS: Partial<Record<Rota['tela'], ReactNode>> = {
  privacidade: <PaginaPrivacidade />,
  inexistente: <PaginaInexistente />,
}
const TITULOS: Partial<Record<Rota['tela'], string>> = {
  sacola: 'Sacola',
  pronto: 'Seu pedido',
  privacidade: 'Privacidade',
  inexistente: 'Página não encontrada',
}

/** Um canvas para a página toda. Para com uma janela por cima. */
function Petalas({
  estilo,
  fundo,
  chuvaRef,
}: {
  estilo: DefinicaoDoEstilo
  fundo: boolean
  chuvaRef: RefObject<Chuva | null>
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { cores, forma } = estilo.petalas
  const petalas = usePetalas(canvas, { cores, forma, fundo })
  useEffect(() => {
    chuvaRef.current = petalas.chuva
    return () => {
      chuvaRef.current = null
    }
  }, [chuvaRef, petalas.chuva])
  return <canvas ref={canvas} className="petalas" aria-hidden="true" />
}

/** O que os estilos pedem à loja. Nunca muda, para um toque não redesenhar a página. */
function useAcoes(loja: LojaPublica, estilo: DefinicaoDoEstilo, abrirFavoritas: () => void) {
  const navegar = useNavigate()
  const agora = useRef({ loja, estilo, navegar })
  useLayoutEffect(() => {
    agora.current = { loja, estilo, navegar }
  })
  const chuvaRef = useRef<Chuva | null>(null)

  const acoes = useMemo<AcoesDaLoja>(() => {
    function voar(origem: Element | null | undefined, foto: string | null) {
      const destino = document.querySelector('[data-sacola]')
      if (!origem || !destino) return
      vooAteSacola({
        origem,
        destino,
        foto,
        voo: agora.current.estilo.voo,
        aoChegar: () => {
          const { x, y, width, height } = destino.getBoundingClientRect()
          chuvaRef.current?.(x + width / 2, y + height / 2, ESTOURO_DA_SACOLA)
        },
      })
    }
    return {
      abrirProduto(id) {
        if (!acabouDeFechar()) void agora.current.navegar(`/p/${id}`, DENTRO)
      },
      abrirSacola: () => void agora.current.navegar('/lista', DENTRO),
      abrirFavoritas,
      chuva: (x, y, quantidade) => chuvaRef.current?.(x, y, quantidade),
      porNaSacola(produto, quantidade, origem) {
        if (produto.emFalta) return
        const resultado = colocarNaSacola(produto, quantidade)
        if (resultado === 'cheia') {
          avisarNaLoja('Sua sacola já tem 20 produtos diferentes. Tire um para colocar outro.')
          return
        }
        avisarNaLoja(
          resultado === 'maximo'
            ? 'O máximo é 20 de cada. Sua sacola ficou com 20.'
            : `${produto.nome} na sacola`,
        )
        voar(origem, produto.fotoId)
      },
      porAssinatura(tamanho, ritmo, origem) {
        const { clube, produtos } = agora.current.loja
        const valor = valorDoClube(clube, tamanho, ritmo)
        const oferta = clube?.tamanhos.find((opcao) => opcao.tamanho === tamanho)
        if (!valor || !oferta) return
        escolherClube({ tamanho, ritmo, vistoCentavos: valor.mensalCentavos })
        avisarNaLoja(`Assinatura ${oferta.nome} na sacola`)
        voar(origem, produtos.find(({ fotoId }) => fotoId)?.fotoId ?? null)
      },
    }
  }, [abrirFavoritas])
  return { acoes, chuvaRef }
}

export function Site({
  loja: publica,
  estilo,
  semConexao,
}: {
  loja: LojaPublica
  estilo: DefinicaoDoEstilo
  semConexao: boolean
}) {
  const { pathname, state, key } = useLocation()
  const navegar = useNavigate()
  const movimento = useMovimento()
  const pedido = usePedidoFeito()
  const rota = lerRota(pathname)
  const { visual } = publica
  const pronta = usePronta(visual)
  const [comAbertura] = useState(rota.tela === 'inicio')
  const [favoritasAbertas, setFavoritasAbertas] = useState(false)
  const [abrirFavoritas] = useState(() => () => setFavoritasAbertas(true))
  const fechando = useRef(false)
  const { acoes, chuvaRef } = useAcoes(publica, estilo, abrirFavoritas)

  const loja = useMemo(() => paraPagina(publica), [publica])
  const valor = useMemo<ValorDaLoja>(
    () => ({ ...acoes, loja, publica, estilo, previa: false }),
    [acoes, loja, publica, estilo],
  )

  const pagina = !TEXTOS[rota.tela]
  useFocoNoTitulo(pagina ? '/' : pathname)
  const produto =
    rota.tela === 'produto' ? loja.produtos.find(({ id }) => id === rota.id) : undefined
  useTitulo(TITULOS[rota.tela] ?? produto?.nome, loja.nome)

  useLayoutEffect(() => aplicarTema(document.documentElement, visual), [visual])
  useLayoutEffect(() => {
    acertarComALoja(publica)
    acertarFavoritas(publica.produtos)
  }, [publica])
  useLayoutEffect(() => {
    document.documentElement.dataset.movimento = movimento
    if (movimento === 'parado') pararVoo()
  }, [movimento])
  useEffect(
    () => () => {
      pararVoo()
      delete document.documentElement.dataset.movimento
    },
    [],
  )

  const sumiu = rota.tela === 'produto' && !produto
  useEffect(() => {
    if (!sumiu) return
    avisarNaLoja('Este produto não está mais no catálogo.')
    void navegar('/', { replace: true })
  }, [sumiu, navegar])

  useLayoutEffect(() => {
    fechando.current = false
  }, [key])

  /** Uma vez por endereço: voltar duas tiraria a pessoa da loja. */
  function fecharJanela() {
    if (fechando.current) return
    fechando.current = true
    marcarFechamento()
    if ((state as { dentro?: boolean } | null)?.dentro) void navegar(-1)
    else void navegar('/', { replace: true })
  }

  if (rota.tela === 'produto' && rota.antiga) {
    return <Navigate to={`/p/${rota.id}`} replace state={state} />
  }
  if (rota.tela === 'pronto' && !pedido) return <Navigate to="/" replace />

  const comJanela = favoritasAbertas || rota.tela !== 'inicio'
  return (
    <ContextoDaLoja value={valor}>
      <MolduraDaLoja texto={TEXTOS[rota.tela]} faixa={<SemInternet falhou={semConexao} />}>
        {pagina && movimento === 'cheio' && (
          <Petalas estilo={estilo} fundo={estilo.petalas.fundo && !comJanela} chuvaRef={chuvaRef} />
        )}
        {produto && <JanelaDoProduto key={produto.id} produto={produto} aoFechar={fecharJanela} />}
        {rota.tela === 'sacola' && (
          <Sacola
            aoFechar={fecharJanela}
            aoConcluir={() => void navegar('/pronto', { replace: true, state })}
          />
        )}
        {rota.tela === 'pronto' && pedido && (
          <CenaDeCompra
            titulo={estilo.textos.cenaTitulo}
            apoio={
              pedido.comClube
                ? 'Falta só enviar a mensagem no WhatsApp. A loja confirma o pedido e combina a assinatura.'
                : estilo.textos.cenaApoio
            }
            linkDoWhatsapp={linkDoWhatsapp(loja.whatsapp, pedido.mensagem)}
            fotos={pedido.fotos}
            aoVoltar={fecharJanela}
          />
        )}
        {favoritasAbertas && <Favoritas aoFechar={() => setFavoritasAbertas(false)} />}
        <AvisoDaLoja />
        {comAbertura && <Abertura nome={loja.nome} definicao={estilo.abertura} pronta={pronta} />}
      </MolduraDaLoja>
    </ContextoDaLoja>
  )
}
