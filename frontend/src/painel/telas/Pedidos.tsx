import { useQuery } from '@tanstack/react-query'
import { type CSSProperties, useState } from 'react'
import { Link } from 'react-router'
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
import { CartaoDoPedido } from '../CartaoDoPedido'
import { consultaDaAgenda, consultaDoLink } from '../consultas'
import { PedidosCarregando } from '../PedidosEmPaginas'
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

function Entregas({ dados, dia }: { dados: PedidosPainel; dia: string | null }) {
  const pedidos = dados.pedidos.filter(({ dataDesejada }) => !dia || dataDesejada === dia)
  if (!dados.existePedido) return <SemPedidos />
  if (!pedidos.length) {
    return (
      <p className="py-6">
        {dia
          ? 'Dia livre. Bom para fotografar flores novas.'
          : 'Nenhuma entrega nos próximos 7 dias.'}
      </p>
    )
  }
  return (
    <div className="g-pedidos">
      {pedidos.map((pedido) => (
        <CartaoDoPedido key={pedido.numero} pedido={pedido} />
      ))}
      {dados.temMais && (
        <p className="text-apoio text-suave">
          Aqui aparecem os 200 primeiros. {dia ? 'Os outros estão em' : 'Toque em um dia ou abra'}{' '}
          "Ver todos".
        </p>
      )}
    </div>
  )
}

function Inicio({ agenda }: { agenda: AgendaPainel }) {
  const { dias } = agenda
  const [tocado, setTocado] = useState<string | null>(null)
  // Virou o dia com a tela aberta: o que saiu da agenda deixa de filtrar.
  const dia = dias.some(({ data }) => data === tocado) ? tocado : null
  const hoje = dias[0]?.data ?? ''
  const fim = dias.at(-1)?.data ?? hoje
  const semana = useQuery({
    queryKey: chaves.pedidosDoDia(hoje, fim),
    queryFn: () => listarPedidosDoDia(hoje, fim),
  })
  // A semana já traz o dia. Só busca de novo se ela veio cortada.
  const cortada = dia !== null && semana.data?.temMais === true
  const doDia = useQuery({
    queryKey: chaves.pedidosDoDia(dia ?? hoje),
    queryFn: () => listarPedidosDoDia(dia ?? hoje, dia ?? hoje),
    enabled: cortada,
  })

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
      <Dias dias={dias} escolhido={dia} aoEscolher={setTocado} />
      <Dados consulta={cortada ? doDia : semana} esqueleto={<PedidosCarregando />}>
        {(dados) => <Entregas dados={dados} dia={dia} />}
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
