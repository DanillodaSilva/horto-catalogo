import { ArrowUp } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { PedidoPainel } from '../api/tipos'
import { Botao } from '../componentes/Botao'
import { pedidosNovos } from './avisos/textos'
import { CartaoDoPedido } from './CartaoDoPedido'
import { useOcupada } from './ocupada'
import type { Procurado } from './procurado'

/**
 * Pedido que chega não empurra a lista enquanto a pessoa mexe nela: fica atrás de "1 pedido novo".
 * Vale para qualquer atualização, não só a do sino.
 */
export function ListaDePedidos({
  pedidos,
  comRecebido,
  procurado = null,
  aoDestacar,
  vazio,
  children,
}: {
  pedidos: PedidoPainel[]
  comRecebido?: boolean
  /** Cartão para mostrar e destacar, se estiver na lista. */
  procurado?: Procurado | null
  /** O destaque terminou. */
  aoDestacar?: () => void
  vazio: ReactNode
  /** Depois do último cartão. */
  children?: ReactNode
}) {
  const ocupada = useOcupada()
  const quadro = useRef<HTMLDivElement>(null)
  const maior = Math.max(0, ...pedidos.map(({ id }) => id))
  // O id só cresce: o que passa deste chegou depois.
  const [aceito, setAceito] = useState(maior)
  if (maior > aceito && (!ocupada || procurado)) setAceito(maior)

  const mostrados = pedidos.filter(({ id }) => id <= aceito)
  const retidos = pedidos.length - mostrados.length

  function mostrarNovos() {
    const primeiro = pedidos.find(({ id }) => id > aceito)
    flushSync(() => setAceito(maior))
    quadro.current?.scrollIntoView?.({ block: 'start' })
    const titulo = document.getElementById(`pedido-${primeiro?.numero}`)
    titulo?.focus({ preventScroll: true })
    titulo?.closest('.g-pedido')?.scrollIntoView?.({ block: 'nearest' })
  }

  return (
    <div ref={quadro}>
      <div className="g-chegaram" role="status">
        {retidos > 0 && (
          <Botao variante="sol" icone={ArrowUp} onClick={mostrarNovos}>
            {pedidosNovos(retidos)}
          </Botao>
        )}
      </div>
      {mostrados.length ? (
        <div className="g-pedidos">
          {mostrados.map((pedido) => (
            <CartaoDoPedido
              key={pedido.numero}
              pedido={pedido}
              comRecebido={comRecebido}
              procurado={pedido.id === procurado?.id}
              destacar={procurado?.destacar}
              aoDestacar={aoDestacar}
            />
          ))}
          {children}
        </div>
      ) : (
        vazio
      )}
    </div>
  )
}
