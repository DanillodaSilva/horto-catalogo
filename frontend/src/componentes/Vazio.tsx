import type { LucideIcon } from 'lucide-react'
import { Info, Sprout } from 'lucide-react'
import type { ReactNode } from 'react'
import { Botao } from './Botao'
import { Icone } from './Icone'

/** Nada para mostrar. `principal`: o título é o h1 da tela. Em children, o botão ou link. */
export function Vazio({
  titulo,
  texto,
  principal = false,
  icone = Sprout,
  children,
}: {
  titulo?: string
  texto?: string
  principal?: boolean
  icone?: LucideIcon
  children?: ReactNode
}) {
  const Titulo = principal ? 'h1' : 'h2'
  return (
    <div className="grid justify-items-center gap-3.5 py-[60px] text-center">
      <Icone de={icone} tamanho={38} className="text-preco" />
      {titulo && <Titulo className={principal ? undefined : 'text-h3'}>{titulo}</Titulo>}
      {texto && <p>{texto}</p>}
      {children}
    </div>
  )
}

/** A tela não abriu. */
export function ErroTela({
  titulo = 'Não deu para carregar',
  principal,
  ocupado,
  aoTentar,
}: {
  titulo?: string
  principal?: boolean
  /** Enquanto tenta: isFetching da consulta. */
  ocupado?: boolean
  aoTentar: () => void
}) {
  return (
    <div role="alert">
      <Vazio
        icone={Info}
        titulo={titulo}
        texto="Confira sua internet e tente de novo."
        principal={principal}
      >
        <Botao ocupado={ocupado} textoOcupado="Tentando" onClick={aoTentar}>
          Tentar de novo
        </Botao>
      </Vazio>
    </div>
  )
}
