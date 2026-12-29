import { type InfiniteData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { chaves } from '../../api/chaves'
import { listarPedidos, mudarStatusDoPedido } from '../../api/painel'
import type { PedidoPainel, PedidosPainel, Periodo, StatusPedido } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Aviso } from '../../componentes/Aviso'
import { Botao } from '../../componentes/Botao'
import { Esqueleto } from '../../componentes/Carregando'
import { Chips } from '../../componentes/Chips'
import { caixa, classes, duas } from '../../componentes/estilos'
import { Numeros } from '../../componentes/Numeros'
import { Selo } from '../../componentes/Selo'
import { Soma } from '../../componentes/Soma'
import { Vazio } from '../../componentes/Vazio'
import { formatarData, formatarInstante } from '../../util/datas'
import { formatarPreco } from '../../util/preco'
import { toqueRepetido, useMudancaNaHora } from '../consultas'
import { Dados } from '../../gestao/Dados'
import { comStatus } from '../pedidos'
import { useTituloDoPainel } from '../useTituloDoPainel'

const PERIODOS: readonly { valor: Periodo; rotulo: string }[] = [
  { valor: '7D', rotulo: '7 dias' },
  { valor: '30D', rotulo: '30 dias' },
  { valor: 'TUDO', rotulo: 'Tudo' },
]

const STATUS = {
  ENVIADO: { selo: 'Enviado', tom: 'enviado', outros: ['VENDIDO', 'NAO_VENDEU'] },
  VENDIDO: { selo: 'Vendido', tom: 'normal', outros: ['NAO_VENDEU'] },
  NAO_VENDEU: { selo: 'Não vendeu', tom: 'ruim', outros: ['VENDIDO'] },
} as const

function Cartao({ pedido }: { pedido: PedidoPainel }) {
  const { numero, status, itens, modalidade, dataDesejada, criadoEm, totalCentavos } = pedido
  const cliente = useQueryClient()
  const mudar = useMudancaNaHora<StatusPedido, PedidoPainel>({
    chave: ['status', numero],
    lista: chaves.pedidosTodos,
    atual: status,
    aplicar: (novo) =>
      cliente.setQueriesData<InfiniteData<PedidosPainel>>(
        { queryKey: chaves.pedidosTodos },
        (dados) => comStatus(dados, numero, novo),
      ),
    enviar: (novo) => mudarStatusDoPedido(numero, novo),
    aoConfirmar: () => void cliente.invalidateQueries({ queryKey: chaves.pedidosTodos }),
  })
  const { selo, tom, outros } = STATUS[status]
  return (
    <article className={classes(caixa, 'gap-3!')} aria-labelledby={`pedido-${numero}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`pedido-${numero}`} className="text-h3">
          Pedido {numero}
        </h2>
        <Selo tom={tom}>{selo}</Selo>
      </div>
      <ul className="wrap-anywhere">
        {itens.map(({ nome, quantidade }, indice) => (
          <li key={indice}>
            {quantidade}x {nome}
          </li>
        ))}
      </ul>
      <p className="text-apoio text-suave">
        {modalidade === 'ENTREGA' ? 'Entrega' : 'Retirada'}, para {formatarData(dataDesejada)}
        <br />
        Recebido em {formatarInstante(criadoEm)}
      </p>
      <Soma centavos={totalCentavos} />
      <div className="flex flex-wrap gap-3">
        {/* Pela posição: o botão tocado continua na tela com o novo sentido, e o foco com ele. */}
        {outros.map((outro, indice) => (
          <Botao
            key={indice}
            variante={status === 'ENVIADO' && indice === 0 ? 'cheio' : 'contorno'}
            aria-describedby={`pedido-${numero}`}
            onClick={(evento) => {
              if (toqueRepetido(evento)) return
              void mudar(outro)
              avisar(`Pedido ${numero}: ${STATUS[outro].selo.toLowerCase()}`)
            }}
          >
            {outro === 'VENDIDO' ? 'Marcar vendido' : 'Não vendeu'}
          </Botao>
        ))}
      </div>
    </article>
  )
}

function EsqueletoDosPedidos() {
  return (
    <>
      <Esqueleto className="my-[18px] h-[90px]" />
      <div className={duas}>
        <Esqueleto className="h-[260px]" />
        <Esqueleto className="h-[260px]" />
      </div>
    </>
  )
}

export function Pedidos() {
  useTituloDoPainel('Pedidos')
  const [periodo, setPeriodo] = useState<Periodo>('30D')
  const consulta = useInfiniteQuery({
    queryKey: chaves.pedidos(periodo),
    queryFn: ({ pageParam }) => listarPedidos({ periodo, antesDe: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: ({ temMais, pedidos }) => (temMais ? pedidos.at(-1)?.numero : undefined),
  })
  const { data, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = consulta
  const falhouMais = consulta.isFetchNextPageError
  return (
    <>
      <h1>Pedidos</h1>
      <div className="mt-[18px]">
        <Chips rotulo="Período" opcoes={PERIODOS} valor={periodo} aoMudar={setPeriodo} />
      </div>
      <Dados
        consulta={{ data, isError: isError && !falhouMais, refetch }}
        esqueleto={<EsqueletoDosPedidos />}
      >
        {({ pages }) => {
          const ultima = pages.at(-1)
          const pedidos = pages.flatMap((pagina) => pagina.pedidos)
          return (
            <>
              {ultima && (
                <Numeros
                  itens={[
                    { valor: ultima.resumo.recebidos, rotulo: 'recebidos' },
                    { valor: ultima.resumo.vendidos, rotulo: 'vendidos' },
                    {
                      valor: formatarPreco(ultima.resumo.valorVendidoCentavos),
                      rotulo: 'em vendas',
                    },
                  ]}
                />
              )}
              <p className="text-apoio text-suave">
                "Enviado" quer dizer que o cliente tocou em Pedir pelo WhatsApp. Você marca se a
                venda aconteceu.
              </p>
              {pedidos.length ? (
                <div className={duas}>
                  {pedidos.map((pedido) => (
                    <Cartao key={pedido.numero} pedido={pedido} />
                  ))}
                </div>
              ) : (
                <Vazio
                  texto={
                    ultima?.existePedido
                      ? 'Nenhum pedido neste período.'
                      : 'Nenhum pedido ainda. Coloque seu link no Instagram para receber o primeiro.'
                  }
                />
              )}
              {hasNextPage && (
                <div className="mt-6 grid justify-items-center gap-3">
                  {falhouMais && (
                    <Aviso tom="erro">
                      Não deu para carregar. Confira sua internet e tente de novo.
                    </Aviso>
                  )}
                  <Botao
                    variante="contorno"
                    ocupado={isFetchingNextPage}
                    textoOcupado="Carregando"
                    onClick={() => void fetchNextPage()}
                  >
                    Ver mais pedidos
                  </Botao>
                </div>
              )}
            </>
          )
        }}
      </Dados>
    </>
  )
}
