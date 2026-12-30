import * as Dialogo from 'radix-ui/dialog'
import { useRef } from 'react'
import { Aviso } from './Aviso'
import { Botao } from './Botao'

interface Props {
  aberta: boolean
  titulo: string
  texto: string
  acao: string
  perigo?: boolean
  ocupado?: boolean
  textoOcupado?: string
  /** Se a ação falhou, o diálogo continua aberto e mostra o motivo. */
  erro?: string | null
  aoConfirmar: () => void
  /** Texto do segundo botão, quando ele também é uma escolha. */
  voltar?: string
  /** Segundo botão, Esc ou toque fora. */
  aoVoltar: () => void
}

/** Arquivo próprio e fora do site do horto: traz o diálogo do Radix. */
export function Confirmacao({
  aberta,
  titulo,
  texto,
  acao,
  perigo = false,
  ocupado = false,
  textoOcupado,
  erro,
  aoConfirmar,
  voltar = 'Voltar',
  aoVoltar,
}: Props) {
  const segundo = useRef<HTMLButtonElement>(null)
  const focoAnterior = useRef<Element | null>(null)

  return (
    <Dialogo.Root
      open={aberta}
      onOpenChange={(abrir) => {
        if (!abrir && !ocupado) aoVoltar()
      }}
    >
      <Dialogo.Portal>
        <Dialogo.Overlay className="fixed inset-0 z-40 bg-[#16301f99]" />
        <Dialogo.Content
          role="alertdialog"
          className="fixed top-1/2 left-1/2 z-50 grid max-h-[90dvh] w-[min(440px,92vw)] -translate-1/2 gap-4 overflow-y-auto overscroll-contain rounded-[26px] bg-papel p-[26px] text-texto"
          onOpenAutoFocus={(evento) => {
            evento.preventDefault()
            focoAnterior.current = document.activeElement
            segundo.current?.focus()
          }}
          // Sem Dialog.Trigger, o Radix não sabe para onde devolver o foco.
          onCloseAutoFocus={(evento) => {
            evento.preventDefault()
            const anterior = focoAnterior.current
            if (anterior instanceof HTMLElement && anterior.isConnected) anterior.focus()
          }}
        >
          <Dialogo.Title asChild>
            <h3 className="wrap-anywhere">{titulo}</h3>
          </Dialogo.Title>
          <Dialogo.Description className="wrap-anywhere">{texto}</Dialogo.Description>
          {erro && <Aviso tom="erro">{erro}</Aviso>}
          <div className="flex flex-wrap gap-3">
            <Botao
              variante={perigo ? 'perigo' : 'cheio'}
              ocupado={ocupado}
              textoOcupado={textoOcupado}
              onClick={aoConfirmar}
            >
              {acao}
            </Botao>
            <Botao ref={segundo} variante="contorno" disabled={ocupado} onClick={aoVoltar}>
              {voltar}
            </Botao>
          </div>
        </Dialogo.Content>
      </Dialogo.Portal>
    </Dialogo.Root>
  )
}
