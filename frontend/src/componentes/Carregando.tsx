import type { ReactNode } from 'react'
import { classes, gradeDeProdutos } from './estilos'

/** Pedaço cinza do esqueleto, com a forma do conteúdo: className="h-[330px]". */
export function Esqueleto({ className }: { className?: string }) {
  return <div className={classes('rounded-[8px] bg-linha', className)} />
}

/** Envolve os esqueletos e conta para o leitor de tela. */
export function Carregando({ children }: { children: ReactNode }) {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">
        Carregando
      </span>
      {children}
    </div>
  )
}

function CartaoCarregando() {
  return (
    <div className="overflow-hidden rounded-loja border border-linha bg-papel">
      <div className="aspect-9/10 bg-linha" />
      <Esqueleto className="m-3 h-[13px]" />
      <Esqueleto className="m-3 h-[13px] w-1/2" />
    </div>
  )
}

export function GradeCarregando() {
  return (
    <div className={gradeDeProdutos}>
      <CartaoCarregando />
      <CartaoCarregando />
      <CartaoCarregando />
      <CartaoCarregando />
    </div>
  )
}

function LinhaCarregando() {
  return (
    <div className="grid grid-cols-[76px_1fr] items-center gap-3.5 border-b border-linha py-3.5">
      <Esqueleto className="aspect-square" />
      <div className="grid gap-3">
        <Esqueleto className="h-[13px]" />
        <Esqueleto className="h-[13px] w-1/2" />
      </div>
    </div>
  )
}

export function LinhasCarregando() {
  return (
    <div>
      <LinhaCarregando />
      <LinhaCarregando />
      <LinhaCarregando />
      <LinhaCarregando />
    </div>
  )
}
