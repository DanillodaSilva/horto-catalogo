import { type ReactNode, useId, useLayoutEffect, useRef } from 'react'
import { classes } from '../../componentes/estilos'
import { marcarFechamento } from './toqueDuplo'

interface PropsDaJanela {
  aberta: boolean
  titulo: string
  lado?: 'centro' | 'direita'
  className?: string
  /** O conteúdo mostra o próprio título, com id e tabIndex recebidos de `children`. */
  semCabecalho?: boolean
  aoFechar(): void
  children: ReactNode | ((titulo: { id: string; tabIndex: -1 }) => ReactNode)
}

/**
 * Janela no centro ou gaveta à direita. O <dialog> nativo prende o foco, fecha com Esc e devolve
 * o foco a quem abriu. Trocar `titulo` rola para o alto e leva o foco até ele.
 */
export function Janela({ aberta, ...resto }: PropsDaJanela) {
  return aberta ? <JanelaAberta {...resto} /> : null
}

function JanelaAberta({
  titulo,
  lado = 'centro',
  className,
  semCabecalho = false,
  aoFechar,
  children,
}: Omit<PropsDaJanela, 'aberta'>) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const id = useId()
  /** Toque que começou dentro e terminou fora é seleção de texto, não pedido para fechar. */
  const comecouFora = useRef(false)

  // De layout: a limpeza roda com a janela ainda na página, e só assim o foco volta a quem abriu.
  useLayoutEffect(() => {
    const janela = dialogo.current
    if (!janela) return
    if (!janela.open) janela.showModal()
    return () => janela.close()
  }, [])

  // De layout também: um campo ou aviso que peça o foco ao aparecer vem depois, e vence.
  useLayoutEffect(() => {
    if (!dialogo.current) return
    dialogo.current.scrollTop = 0
    dialogo.current
      .querySelector<HTMLElement>(`#${CSS.escape(id)}`)
      ?.focus({ preventScroll: true })
  }, [titulo, id])

  const ligacao = { id, tabIndex: -1 } as const
  return (
    // O teclado já fecha com Esc; este toque é só o atalho de quem usa mouse ou dedo.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={dialogo}
      className={classes('janela', lado, className)}
      aria-labelledby={id}
      onPointerDown={(evento) => {
        comecouFora.current = evento.target === evento.currentTarget
      }}
      onClick={(evento) => {
        if (comecouFora.current && evento.target === evento.currentTarget) {
          marcarFechamento()
          evento.currentTarget.close()
        }
      }}
      onClose={() => {
        // Aberta de novo antes de o aviso chegar, ou já fora da tela: não é um fechamento.
        if (dialogo.current && !dialogo.current.open) aoFechar()
      }}
    >
      <div className={classes('janela-topo', semCabecalho && 'solto')}>
        {!semCabecalho && <h2 {...ligacao}>{titulo}</h2>}
        <button
          type="button"
          className="fechar"
          aria-label="Fechar"
          onClick={() => {
            marcarFechamento()
            dialogo.current?.close()
          }}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      {typeof children === 'function' ? children(ligacao) : children}
    </dialog>
  )
}
