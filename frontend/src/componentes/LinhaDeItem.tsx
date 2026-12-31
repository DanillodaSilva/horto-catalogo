import type { ReactNode } from 'react'
import { Foto } from './Foto'

/** Item da lista ou do painel: foto, nome, valor (ou chave) e, embaixo, as ações. */
export function LinhaDeItem({
  fotoId,
  nome,
  apagada,
  titulo,
  valor,
  children,
}: {
  fotoId: string | null
  nome: string
  apagada?: boolean
  /** No lugar do nome simples, quando ele é um link. */
  titulo?: ReactNode
  valor: ReactNode
  children: ReactNode
}) {
  return (
    <li className="grid grid-cols-[76px_1fr_auto] items-center gap-x-3.5 gap-y-2 border-b border-linha py-3.5">
      <Foto
        id={fotoId}
        alt={nome}
        tamanho="pequena"
        apagada={apagada}
        className="row-span-2 aspect-square rounded-miniatura"
      />
      <span className="font-titulo text-item wrap-anywhere">{titulo ?? nome}</span>
      {valor}
      <div className="col-span-2 col-start-2 flex flex-wrap items-center justify-between gap-x-3.5 gap-y-2">
        {children}
      </div>
    </li>
  )
}
