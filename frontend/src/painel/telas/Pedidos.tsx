import { useQuery } from '@tanstack/react-query'
import { type CSSProperties, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { chaves } from '../../api/chaves'
import { listarPedidosDoDia } from '../../api/painel'
import type { AgendaPainel, PedidosPainel } from '../../api/tipos'
import { Esqueleto } from '../../componentes/Carregando'
import { classes, estiloDoBotao } from '../../componentes/estilos'
import { Foto } from '../../componentes/Foto'
import { Preco } from '../../componentes/Preco'
import { Dados } from '../../gestao/Dados'
import { dataPorExtenso, nomeDoMes, semanaCurta } from '../../util/datas'
import { formatarPreco } from '../../util/preco'
import { contar } from '../../util/texto'
import { consultaDaAgenda, consultaDoLink } from '../consultas'
import { FraseDosPedidos } from '../FraseDosPedidos'
import { ListaDePedidos } from '../ListaDePedidos'
import { PedidosCarregando } from '../PedidosEmPaginas'
import { type Procurado, useProcurado } from '../procurado'
import { SemPedidos } from '../SemPedidos'
import { useContagem } from '../useContagem'
import { useTituloDoPainel } from '../useTituloDoPainel'

function Total({ mes, vendidoCentavos, esperando }: AgendaPainel) {
  const visto = useContagem(vendidoCentavos)
  // Só a foto: se não vier, fica o desenho.
  const { data: link } = useQuery(consultaDoLink)
  return (
    <section className="g-total" aria-label={`Vendido em ${nomeDoMes(mes)}`}>
      <div>
        <p>Vendido em {nomeDoMes(mes)}</p>
        <p
          className="g-total-valor"
          style={{ '--letras': formatarPreco(vendidoCentavos).length } as CSSProperties}
        >
          <span aria-hidden="true">
            <Preco centavos={visto} />
          </span>
          <span className="sr-only">{formatarPreco(vendidoCentavos)}</span>
        </p>
        <p role="status">
          {esperando
            ? `${contar(esperando, 'pedido espera', 'pedidos esperam')} a sua resposta`
            : 'Nenhum pedido esperando'}
        </p>
      </div>
      <Foto
        id={link?.fotos[0] ?? null}
        alt=""
        tamanho="grande"
        sizes="(max-width: 700px) 100vw, 45vw"
        prioridade
      />
    </section>
  )
}

function Dias({
  dias,
  escolhido,
  aoEscolher,
}: {
  dias: AgendaPainel['dias']
  escolhido: string | null
  aoEscolher: (dia: string | null) => void
}) {
  return (
    <div className="g-dias" role="group" aria-label="Próximos 7 dias">
      {dias.map(({ data, pedidos }, indice) => {
        const quantos = pedidos ? contar(pedidos, 'pedido', 'pedidos') : 'Livre'
        const nome = indice ? dataPorExtenso(data) : `Hoje, ${dataPorExtenso(data)}`
        return (
          <button
            key={data}
            type="button"
            className={classes(pedidos > 0 && 'g-com-pedido')}
            aria-pressed={data === escolhido}
            aria-label={`${nome}: ${quantos}`}
            onClick={() => aoEscolher(data === escolhido ? null : data)}
          >
            <span>{indice ? semanaCurta(data) : 'Hoje'}</span>
            <b>{Number(data.slice(8))}</b>
            <small>{quantos}</small>
          </button>
        )
      })}
    </div>
  )
}

function Entregas({
  dados,
  dia,
  procurado,
  aoDestacar,
}: {
  dados: PedidosPainel
  dia: string | null
  procurado: Procurado | null
  aoDestacar: () => void
}) {
  const pedidos = dados.pedidos.filter(({ dataDesejada }) => !dia || dataDesejada === dia)
  return (
    <ListaDePedidos
      // Outro dia é outra lista: o que estava à espera entra.
      key={dia}
      pedidos={pedidos}
      procuradoId={procurado?.id}
      aoDestacar={aoDestacar}
      vazio={
        dados.existePedido ? (
          <p className="py-6">
            {dia
              ? 'Dia livre. Bom para fotografar flores novas.'
              : 'Nenhuma entrega nos próximos 7 dias.'}
          </p>
        ) : (
          <SemPedidos />
        )
      }
    >
      {dados.temMais && (
        <p className="text-apoio text-suave">
          Aqui aparecem os 200 primeiros. {dia ? 'Os outros estão em' : 'Toque em um dia ou abra'}{' '}
          "Ver todos".
        </p>
      )}
    </ListaDePedidos>
  )
}

function Inicio({ agenda }: { agenda: AgendaPainel }) {
  const { dias } = agenda
  const [tocado, setTocado] = useState<string | null>(null)
  const { procurado, esquecer } = useProcurado()
  const navegar = useNavigate()
  const hoje = dias[0]?.data ?? ''
  const fim = dias.at(-1)?.data ?? hoje
  const semana = useQuery({
    queryKey: chaves.pedidosDoDia(hoje, fim),
    queryFn: () => listarPedidosDoDia(hoje, fim),
  })
  const naSemana = semana.data?.pedidos.some(({ id }) => id === procurado?.id)
  // Virou o dia com a tela aberta: o que saiu da agenda deixa de filtrar.
  let dia = dias.some(({ data }) => data === tocado) ? tocado : null
  // "Ver pedido" passa por cima do filtro. Só escolhe o dia se a semana veio cortada.
  if (procurado) dia = semana.data?.temMais && !naSemana ? procurado.data : null
  // A semana já traz o dia. Só busca de novo se ela veio cortada.
  const cortada = dia !== null && semana.data?.temMais === true
  const doDia = useQuery({
    queryKey: chaves.pedidosDoDia(dia ?? hoje),
    queryFn: () => listarPedidosDoDia(dia ?? hoje, dia ?? hoje),
    enabled: cortada,
  })

  const lista = cortada ? doDia : semana
  useEffect(() => {
    if (!procurado) return
    if (dias.some(({ data }) => data === procurado.data)) {
      if (!lista.data || lista.isFetching) return
      if (lista.data.pedidos.some(({ id }) => id === procurado.id)) return
      if (lista.dataUpdatedAt < procurado.em && !lista.isError) return void lista.refetch()
    }
    // Entrega fora dos 7 dias, ou o pedido mudou: em "Todos os pedidos" os novos vêm primeiro.
    void navegar('/pedidos', { replace: true, state: { procurado } })
  }, [procurado, dias, lista, navegar])

  /** Fim do destaque ou outro dia tocado: o filtro que está na tela passa a ser o da pessoa. */
  function filtrar(novo: string | null) {
    setTocado(novo)
    if (procurado) void esquecer()
  }

  let titulo = 'Próximas entregas'
  if (dia) titulo = dia === hoje ? 'Entregas de hoje' : dataPorExtenso(dia).replace(/^./, (letra) => letra.toUpperCase())

  return (
    <>
      <Total {...agenda} />
      <div className="g-cabeca">
        <h2 aria-live="polite">{titulo}</h2>
        <Link to="/pedidos" className={estiloDoBotao('contorno')}>
          Ver todos
        </Link>
      </div>
      <Dias dias={dias} escolhido={dia} aoEscolher={filtrar} />
      <FraseDosPedidos />
      <Dados consulta={lista} esqueleto={<PedidosCarregando />}>
        {(dados) => (
          <Entregas dados={dados} dia={dia} procurado={procurado} aoDestacar={() => filtrar(dia)} />
        )}
      </Dados>
      <p className="mt-6 text-apoio text-suave">
        Os dados de quem comprou estão na conversa do WhatsApp.
      </p>
    </>
  )
}

export function Pedidos() {
  useTituloDoPainel('Pedidos')
  const consulta = useQuery(consultaDaAgenda)
  return (
    <>
      <h1 className="sr-only">Pedidos</h1>
      <Dados
        consulta={consulta}
        esqueleto={
          <div className="grid gap-[26px]">
            <Esqueleto className="h-[330px] rounded-[30px]" />
            <Esqueleto className="h-[104px] rounded-[20px]" />
            <PedidosCarregando />
          </div>
        }
      >
        {(agenda) => <Inicio agenda={agenda} />}
      </Dados>
    </>
  )
}
