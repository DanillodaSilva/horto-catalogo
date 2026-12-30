import { X } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import type { PedidoNovo } from '../../api/tipos'
import { Botao } from '../../componentes/Botao'
import { Icone } from '../../componentes/Icone'
import { Preco } from '../../componentes/Preco'
import type { Novidade } from './novidades'
import { pedidosNovos } from './textos'

const NA_TELA_MS = 10_000
const SAIDA_MS = 160

function acompanharAba(aoMudar: () => void) {
  document.addEventListener('visibilitychange', aoMudar)
  return () => document.removeEventListener('visibilitychange', aoMudar)
}

/** Conta só o tempo em que a pessoa pode ler. Recomeça com outra key. */
function Relogio({ parado, aoAcabar }: { parado: boolean; aoAcabar: () => void }) {
  const resta = useRef(NA_TELA_MS)
  const acabar = useEffectEvent(aoAcabar)
  useEffect(() => {
    if (parado) return
    const comeco = performance.now()
    const fim = setTimeout(acabar, resta.current)
    return () => {
      clearTimeout(fim)
      resta.current = Math.max(0, resta.current - (performance.now() - comeco))
    }
  }, [parado])
  return null
}

function Conteudo({
  novidade: { vez, quantos, pedido, maisNovo },
  aoVer,
  aoVerTodos,
  aoFechar,
}: Omit<Props, 'novidade'> & { novidade: Novidade }) {
  const escondida = useSyncExternalStore(acompanharAba, () => document.hidden)
  const [comMouse, setComMouse] = useState(false)
  const [comFoco, setComFoco] = useState(false)
  // Outra chegada no meio da saída muda a vez, e a mensagem volta.
  const [saindo, setSaindo] = useState<number | null>(null)
  const sai = saindo === vez

  const terminou = useEffectEvent(() => aoFechar(comFoco))
  useEffect(() => {
    if (!sai) return
    const fim = setTimeout(terminou, SAIDA_MS)
    return () => clearTimeout(fim)
  }, [sai])

  return (
    <div
      className="g-mensagem"
      data-saindo={sai || undefined}
      // No toque, o "mouse" ficaria em cima para sempre.
      onPointerEnter={({ pointerType }) => setComMouse(pointerType === 'mouse')}
      onPointerLeave={() => setComMouse(false)}
      onFocus={() => setComFoco(true)}
      onBlur={({ currentTarget, relatedTarget }) => setComFoco(currentTarget.contains(relatedTarget))}
    >
      <Relogio
        key={vez}
        parado={escondida || comMouse || comFoco || sai}
        aoAcabar={() => setSaindo(vez)}
      />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{pedido ? 'Pedido novo' : pedidosNovos(quantos)}</p>
        <p className="g-mensagem-texto">
          {pedido ? (
            <>
              {pedido.resumo},{' '}
              <span className="whitespace-nowrap">
                <Preco centavos={pedido.totalCentavos} />
              </span>
            </>
          ) : (
            'Veja quais são na lista.'
          )}
        </p>
        <Botao variante="sol" className="mt-2.5" onClick={() => (pedido ? aoVer(pedido) : aoVerTodos(maisNovo))}>
          {pedido ? 'Ver pedido' : 'Ver pedidos'}
        </Botao>
      </div>
      <button
        type="button"
        className="-mt-1.5 -mr-2 grid size-11 flex-none place-items-center rounded-full"
        aria-label="Fechar aviso"
        onClick={() => setSaindo(vez)}
      >
        <Icone de={X} />
      </button>
    </div>
  )
}

interface Props {
  novidade: Novidade | null
  aoVer: (pedido: PedidoNovo) => void
  aoVerTodos: (maisNovo: PedidoNovo | null) => void
  /** `comFoco`: o foco estava na mensagem e precisa de outro lugar. */
  aoFechar: (comFoco: boolean) => void
}

/** Pedido que chegou com o painel aberto. Não rouba o foco. */
export function Mensagem({ novidade, ...acoes }: Props) {
  return (
    // Já na página antes do texto: senão o leitor de tela não anuncia.
    <div role="status">{novidade && <Conteudo novidade={novidade} {...acoes} />}</div>
  )
}
