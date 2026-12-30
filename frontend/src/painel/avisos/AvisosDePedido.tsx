import { hashKey, useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { chaves } from '../../api/chaves'
import { ErroSemInternet } from '../../api/cliente'
import { listarPedidosNovos } from '../../api/painel'
import type { AgendaPainel, PedidoNovo, PedidosNovos } from '../../api/tipos'
import { Aviso } from '../../componentes/Aviso'
import { procurar } from '../procurado'
import './avisos.css'
import { ContextoDosAvisos } from './contexto'
import { criarEntreAbas } from './entreAbas'
import { Mensagem } from './Mensagem'
import { criarVigia, FALHAS_PARA_AVISAR, intervaloMs, type Novidade, somarNovidade } from './novidades'
import { somDoAviso } from './preferencias'
import { Sino } from './Sino'
import { notificar, podeNotificar } from './sistema'
import { criarSom } from './som'
import { useConectado } from './useConectado'
import { criarFilaDeVistos } from './vistos'

/**
 * Consulta os pedidos novos em qualquer tela e avisa. Vive do entrar ao sair: com outro horto na
 * mesma aba, começa do zero e calado.
 */
export function AvisosDePedido({
  children,
}: {
  children: (pecas: { sino: ReactNode; faixa: ReactNode }) => ReactNode
}) {
  const cliente = useQueryClient()
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const conectado = useConectado()
  const sino = useRef<HTMLButtonElement>(null)
  const [falhas, setFalhas] = useState(0)
  const [aberto, setAberto] = useState(false)
  const [novidade, setNovidade] = useState<Novidade | null>(null)
  const [chegadas, setChegadas] = useState(0)
  const [{ vigia, som, abas, vistos }] = useState(() => ({
    vigia: criarVigia(),
    som: criarSom(),
    abas: criarEntreAbas(),
    vistos: criarFilaDeVistos(cliente),
  }))

  useEffect(() => {
    const desligar = [som.ligar(), abas.ligar(), vistos.ligar()]
    return () => desligar.forEach((um) => um())
  }, [som, abas, vistos])

  const consulta = useQuery({
    queryKey: chaves.pedidosNovos,
    queryFn: async () => {
      const buscar = async () => {
        try {
          const novos = await listarPedidosNovos()
          setFalhas(0)
          return novos
        } catch (erro) {
          setFalhas((antes) => antes + 1)
          throw erro
        }
      }
      try {
        return await buscar()
      } catch (erro) {
        // Presa até o limite: esperar mais 20 s atrasaria o aviso. Pergunta de novo, uma vez.
        if (erro instanceof ErroSemInternet && erro.demorou) return await buscar()
        throw erro
      }
    },
    // Quem repete é o intervalo: assim três falhas são três consultas.
    retry: false,
    refetchInterval: intervaloMs(falhas),
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  })
  const { data } = consulta

  const rota = useRef(pathname)
  useEffect(() => {
    rota.current = pathname
  }, [pathname])

  const avisos = useMemo(() => {
    const irPara = (pedido: PedidoNovo) => {
      vistos.marcar(pedido.id)
      setNovidade(null)
      setAberto(false)
      // "Pedidos" mostra 7 dias. Entrega depois disso só aparece em "Todos os pedidos".
      const dias = cliente.getQueryData<AgendaPainel>(chaves.agenda)?.dias
      const naSemana = !dias || dias.some((dia) => dia.data === pedido.data)
      const para = naSemana ? '/' : '/pedidos'
      navegar(para, { state: procurar(pedido), replace: rota.current === para })
    }
    // Leva ao mais novo, com o foco nele: quem já está lá, com a lista rolada, também chega.
    const irParaTodos = (maisNovo: PedidoNovo | null) => {
      setNovidade(null)
      setAberto(false)
      navegar('/pedidos', {
        state: maisNovo && procurar(maisNovo, { destacar: false }),
        replace: rota.current === '/pedidos',
      })
    }
    return { marcarVisto: vistos.marcar, verPedido: irPara, verTodos: irParaTodos }
  }, [cliente, navegar, vistos])

  const aoChegar = useEffectEvent((novos: PedidosNovos) => {
    const chegada = vigia.conferir(novos)
    if (chegada.mudou) void cliente.invalidateQueries({ queryKey: chaves.pedidosTodos })
    if (!chegada.quantos) return
    const { quantos, pedidos, memoria } = chegada
    const unico = quantos === 1 ? (pedidos[0] ?? null) : null

    setChegadas((antes) => antes + 1)
    // Com a lista do sino aberta, a linha nova já está à vista.
    if (!aberto) setNovidade((antes) => somarNovidade(antes, chegada))
    if (somDoAviso.ligada()) void abas.umaSo('som', memoria.ultimoId, som.tocar)
    if (!document.hidden) {
      abas.jaFoi('sistema', memoria.ultimoId)
    } else if (podeNotificar()) {
      void abas.umaSo('sistema', memoria.ultimoId, async () => {
        // Quem está com o painel na frente já vai ver a mensagem.
        if (await abas.outraAVista()) return false
        return notificar(quantos, unico, memoria.ultimoId, () =>
          unico ? avisos.verPedido(unico) : avisos.verTodos(pedidos[0] ?? null),
        )
      })
    }
  })
  // Cada resposta conta uma vez, mesmo que o React monte a tela de novo.
  useEffect(
    () =>
      cliente.getQueryCache().subscribe((evento) => {
        if (evento.type !== 'updated' || evento.action.type !== 'success') return
        if (evento.query.queryHash !== hashKey(chaves.pedidosNovos)) return
        aoChegar(evento.query.state.data as PedidosNovos)
        // A conexão voltou: o que ficou na fila pode sair.
        if (!evento.action.manual) vistos.tentarDeNovo()
      }),
    [cliente, vistos],
  )

  const naoVistos = data?.naoVistos ?? 0
  const contexto = useMemo(() => ({ ...avisos, naoVistos }), [avisos, naoVistos])

  return (
    <ContextoDosAvisos value={contexto}>
      {children({
        sino: (
          <Sino
            ref={sino}
            consulta={consulta}
            chegadas={chegadas}
            aberto={aberto}
            aoMudar={(abrir) => {
              setAberto(abrir)
              if (abrir) setNovidade(null)
            }}
            aoVer={avisos.verPedido}
            aoVerTodos={avisos.verTodos}
            som={som}
          />
        ),
        // Sem internet, o aviso do aparelho já conta.
        faixa: falhas >= FALHAS_PARA_AVISAR && conectado && (
          <div className="px-margem pt-3">
            <Aviso tom="atencao">Os pedidos pararam de atualizar. Tentando de novo.</Aviso>
          </div>
        ),
      })}
      <Mensagem
        novidade={novidade}
        aoVer={avisos.verPedido}
        aoVerTodos={avisos.verTodos}
        aoFechar={(comFoco) => {
          setNovidade(null)
          if (comFoco) sino.current?.focus({ preventScroll: true })
        }}
      />
    </ContextoDosAvisos>
  )
}
