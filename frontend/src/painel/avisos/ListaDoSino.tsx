import { type UseQueryResult, useMutation, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import type { RefObject } from 'react'
import { Link } from 'react-router'
import { marcarPedidosVistos } from '../../api/painel'
import type { PedidoNovo, PedidosNovos } from '../../api/tipos'
import { Aviso } from '../../componentes/Aviso'
import { Botao } from '../../componentes/Botao'
import { Carregando, Esqueleto } from '../../componentes/Carregando'
import { linkNoTexto } from '../../componentes/estilos'
import { Icone } from '../../componentes/Icone'
import { Preco } from '../../componentes/Preco'
import { Ajustes } from './Ajustes'
import type { Som } from './som'
import { haQuantoTempo, pedidosNovos, quandoEntregar } from './textos'
import { useConectado } from './useConectado'
import { aplicarVistos } from './vistos'

function Linha({ pedido, agora, aoVer }: { pedido: PedidoNovo; agora: number; aoVer: () => void }) {
  return (
    <li>
      <button type="button" className="g-aviso" onClick={aoVer}>
        <span className="g-aviso-resumo">{pedido.resumo}</span>{' '}
        <span className="g-aviso-total">
          <Preco centavos={pedido.totalCentavos} />
        </span>{' '}
        <span className="g-aviso-quando">
          {quandoEntregar(pedido, agora)} · {haQuantoTempo(pedido.criadoEm, agora)}
        </span>
      </button>
    </li>
  )
}

/** Dentro do balão. Abrir não marca nada como visto. */
export function ListaDoSino({
  titulo,
  consulta,
  aoVer,
  aoVerTodos,
  som,
}: {
  titulo: RefObject<HTMLHeadingElement | null>
  consulta: UseQueryResult<PedidosNovos>
  aoVer: (pedido: PedidoNovo) => void
  aoVerTodos: (maisNovo: PedidoNovo | null) => void
  som: Som
}) {
  const cliente = useQueryClient()
  const conectado = useConectado()
  const { data, isError, isFetching, dataUpdatedAt, refetch } = consulta
  const marcar = useMutation({
    mutationFn: marcarPedidosVistos,
    onSuccess: (_, ids) => {
      aplicarVistos(cliente, ids)
      // O botão some junto com a última linha.
      titulo.current?.focus({ preventScroll: true })
    },
  })
  const pedidos = data?.pedidos ?? []
  const sobra = (data?.naoVistos ?? 0) - pedidos.length

  let miolo
  if (!data) {
    if (!conectado) {
      miolo = <p className="px-[18px] pb-6">Sem internet. Os avisos voltam junto com a conexão.</p>
    } else if (isError) {
      miolo = (
        <div role="alert" className="grid justify-items-start gap-3 px-[18px] pb-6">
          <p>Não deu para carregar os avisos.</p>
          <Botao
            variante="contorno"
            ocupado={isFetching}
            textoOcupado="Tentando"
            onClick={() => void refetch()}
          >
            Tentar de novo
          </Botao>
        </div>
      )
    } else {
      miolo = (
        <Carregando>
          <div className="grid gap-2 px-[18px] pb-[18px]">
            <Esqueleto className="h-[76px] rounded-[14px]" />
            <Esqueleto className="h-[76px] rounded-[14px]" />
            <Esqueleto className="h-[76px] rounded-[14px]" />
          </div>
        </Carregando>
      )
    }
  } else if (!pedidos.length && sobra <= 0) {
    miolo = (
      <div className="grid justify-items-center gap-2 py-8">
        <Icone de={Bell} tamanho={38} className="text-preco" />
        <p>Nenhum pedido novo.</p>
      </div>
    )
  } else {
    miolo = (
      <>
        <ul>
          {pedidos.map((pedido) => (
            <Linha key={pedido.id} pedido={pedido} agora={dataUpdatedAt} aoVer={() => aoVer(pedido)} />
          ))}
        </ul>
        {sobra > 0 && (
          <div className="border-t border-linha px-[18px] py-3">
            <p>E mais {pedidosNovos(sobra)}.</p>
            <Link
              to="/pedidos"
              className={`${linkNoTexto} mt-0`}
              onClick={(evento) => {
                evento.preventDefault()
                aoVerTodos(pedidos[0] ?? null)
              }}
            >
              Ver todos os pedidos
            </Link>
          </div>
        )}
      </>
    )
  }

  return (
    <>
      <div className="px-[18px] pt-[18px] pb-2.5">
        <h2 ref={titulo} id="avisos-titulo" tabIndex={-1} className="text-[22px]!">
          Pedidos novos
        </h2>
        <p className="text-apoio text-suave">Deixe o painel aberto para receber avisos.</p>
      </div>
      <div className="g-balao-rola">
        {data && !conectado && (
          <div className="px-[18px] pb-3">
            <Aviso tom="atencao">Sem internet. Esta lista pode estar atrasada.</Aviso>
          </div>
        )}
        {miolo}
      </div>
      <div className="g-balao-pe">
        {pedidos.length > 0 && (
          <div className="grid gap-2">
            {marcar.isError && (
              <p role="alert" className="font-semibold text-erro">
                Não deu para marcar. Tente de novo.
              </p>
            )}
            <Botao
              variante="contorno"
              ocupado={marcar.isPending}
              textoOcupado="Marcando"
              onClick={() => marcar.mutate(pedidos.map(({ id }) => id))}
            >
              Marcar todos como vistos
            </Botao>
          </div>
        )}
        <Ajustes som={som} />
      </div>
    </>
  )
}
