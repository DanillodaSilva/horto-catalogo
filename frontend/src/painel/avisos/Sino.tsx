import type { UseQueryResult } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import * as Balao from 'radix-ui/popover'
import { type RefObject, useRef, useSyncExternalStore } from 'react'
import type { PedidoNovo, PedidosNovos } from '../../api/tipos'
import { Icone } from '../../componentes/Icone'
import { ListaDoSino } from './ListaDoSino'
import type { Som } from './som'
import { numeroCurto, pedidosNovos } from './textos'

const ESTREITA = '(max-width: 820px)'

function acompanharLargura(aoMudar: () => void) {
  const consulta = window.matchMedia?.(ESTREITA)
  consulta?.addEventListener('change', aoMudar)
  return () => consulta?.removeEventListener('change', aoMudar)
}

/** Na coluna e, até 820 px, na barra do alto. Um só no documento. */
export function Sino({
  ref,
  consulta,
  chegadas,
  aberto,
  aoMudar,
  aoVer,
  aoVerTodos,
  som,
}: {
  ref: RefObject<HTMLButtonElement | null>
  consulta: UseQueryResult<PedidosNovos>
  /** Muda a cada chegada: balança o sino. */
  chegadas: number
  aberto: boolean
  aoMudar: (aberto: boolean) => void
  aoVer: (pedido: PedidoNovo) => void
  aoVerTodos: (maisNovo: PedidoNovo | null) => void
  som: Som
}) {
  const estreita = useSyncExternalStore(
    acompanharLargura,
    () => window.matchMedia?.(ESTREITA).matches === true,
  )
  const titulo = useRef<HTMLHeadingElement>(null)
  const naoVistos = consulta.data?.naoVistos ?? 0

  return (
    <Balao.Root open={aberto} onOpenChange={aoMudar}>
      <Balao.Trigger
        ref={ref}
        className="g-item g-sino"
        aria-label={`Avisos, ${naoVistos ? pedidosNovos(naoVistos) : 'nenhum pedido novo'}`}
      >
        <span className="g-sino-rotulo">
          <span key={chegadas} className={chegadas ? 'g-sino-balanca' : undefined}>
            <Icone de={Bell} />
          </span>
          <span className="g-sino-texto">Avisos</span>
        </span>
        {naoVistos > 0 && (
          <span key={`numero-${chegadas}`} className="g-novos">
            {numeroCurto(naoVistos)}
          </span>
        )}
      </Balao.Trigger>
      <Balao.Portal>
        <Balao.Content
          className="g-balao"
          side={estreita ? 'bottom' : 'right'}
          align={estreita ? 'end' : 'start'}
          // Da borda do botão: 16 até o fim da coluna mais 12, ou 4 até o fim da barra mais 8.
          sideOffset={estreita ? 12 : 28}
          collisionPadding={12}
          aria-labelledby="avisos-titulo"
          onOpenAutoFocus={(evento) => {
            evento.preventDefault()
            titulo.current?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(evento) => {
            evento.preventDefault()
            // Quem já foi para outro lugar (o cartão do pedido, um campo) continua lá.
            if (document.activeElement === document.body) ref.current?.focus({ preventScroll: true })
          }}
        >
          <ListaDoSino
            titulo={titulo}
            consulta={consulta}
            aoVer={aoVer}
            aoVerTodos={aoVerTodos}
            som={som}
          />
        </Balao.Content>
      </Balao.Portal>
    </Balao.Root>
  )
}
