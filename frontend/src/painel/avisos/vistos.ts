import type { InfiniteData, QueryClient } from '@tanstack/react-query'
import { chaves } from '../../api/chaves'
import { ErroApi } from '../../api/cliente'
import { marcarPedidosVistos } from '../../api/painel'
import type { AgendaPainel, PedidosNovos, PedidosPainel } from '../../api/tipos'
import { semOsVistos } from './novidades'

const POR_LOTE = 100
/** Cartões que ficam prontos juntos saem no mesmo envio. */
const JUNTAR_MS = 300

type NoCache = InfiniteData<PedidosPainel> | PedidosPainel | AgendaPainel | undefined

function naPagina(pagina: PedidosPainel, vistos: ReadonlySet<number>) {
  const muda = (pedido: { id: number; visto: boolean }) => !pedido.visto && vistos.has(pedido.id)
  if (!pagina.pedidos.some(muda)) return pagina
  return { ...pagina, pedidos: pagina.pedidos.map((um) => (muda(um) ? { ...um, visto: true } : um)) }
}

/** O servidor confirmou. Mexe só no sino e na marca dos cartões, sem buscar as listas de novo. */
export function aplicarVistos(cliente: QueryClient, ids: readonly number[]) {
  const vistos = new Set(ids)
  const antes = cliente.getQueryData<PedidosNovos>(chaves.pedidosNovos)
  const noSino = antes && semOsVistos(antes, vistos)
  if (noSino && noSino !== antes) cliente.setQueryData(chaves.pedidosNovos, noSino)
  cliente.setQueriesData<NoCache>({ queryKey: chaves.pedidosTodos }, (dados) => {
    if (!dados || 'dias' in dados) return dados
    if (!('pages' in dados)) return naPagina(dados, vistos)
    const pages = dados.pages.map((pagina) => naPagina(pagina, vistos))
    return pages.some((pagina, indice) => pagina !== dados.pages[indice]) ? { ...dados, pages } : dados
  })

  // Leitura que saiu antes da confirmação traria a marca de volta.
  const refazer = (queryKey: readonly string[]) => void cliente.invalidateQueries({ queryKey })
  if (cliente.isFetching({ queryKey: chaves.pedidosTodos })) refazer(chaves.pedidosTodos)
  // Sobraram pedidos fora dos 20, ou o visto era um deles.
  const contaIncerta = noSino && (noSino.naoVistos > noSino.pedidos.length || noSino === antes)
  if (contaIncerta || cliente.isFetching({ queryKey: chaves.pedidosNovos })) refazer(chaves.pedidosNovos)
}

/** Junta os vistos e envia em lotes. Falhou: ficam na fila até a próxima consulta que der certo. */
export function criarFilaDeVistos(cliente: QueryClient) {
  const fila = new Set<number>()
  let espera: ReturnType<typeof setTimeout> | undefined
  let enviando = false
  let ligada = false

  async function enviar() {
    if (enviando || !ligada || !fila.size) return
    const lote = [...fila].slice(0, POR_LOTE)
    enviando = true
    let foi = true
    try {
      await marcarPedidosVistos(lote)
      lote.forEach((id) => fila.delete(id))
      if (ligada) aplicarVistos(cliente, lote)
    } catch (erro) {
      foi = false
      // Recusado por estar errado: insistir não muda.
      if (erro instanceof ErroApi && erro.status === 400) lote.forEach((id) => fila.delete(id))
    } finally {
      enviando = false
    }
    if (foi) await enviar()
  }

  return {
    ligar: () => {
      ligada = true
      return () => {
        ligada = false
        clearTimeout(espera)
      }
    },
    marcar: (id: number) => {
      fila.add(id)
      clearTimeout(espera)
      espera = setTimeout(() => void enviar(), JUNTAR_MS)
    },
    tentarDeNovo: () => void enviar(),
  }
}
