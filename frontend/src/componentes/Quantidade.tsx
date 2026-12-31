import type { ReactNode } from 'react'

const MAXIMO = 20

function Passo({
  rotulo,
  parado,
  aoTocar,
  children,
}: {
  rotulo: string
  parado: boolean
  aoTocar: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      // aria-disabled em vez de disabled: o foco do teclado não se perde ao chegar no limite.
      aria-disabled={parado || undefined}
      onClick={() => {
        if (!parado) aoTocar()
      }}
      className="size-[46px] rounded-loja text-[21px] leading-none aria-disabled:opacity-40"
    >
      {children}
    </button>
  )
}

/** De 1 a 20. Na lista, com `aoTirar`, "−" em 1 tira o item. */
export function Quantidade({
  valor,
  aoMudar,
  aoTirar,
  produto,
}: {
  valor: number
  aoMudar: (valor: number) => void
  aoTirar?: () => void
  /** Na lista, para distinguir os botões: "Menos {produto}". */
  produto?: string
}) {
  const rotulo = (texto: string) => (produto ? `${texto} ${produto}` : texto)
  return (
    <div className="inline-flex items-center rounded-loja border border-linha bg-papel">
      <Passo
        rotulo={rotulo('Menos')}
        parado={valor <= 1 && !aoTirar}
        aoTocar={() => (valor <= 1 ? aoTirar?.() : aoMudar(valor - 1))}
      >
        −
      </Passo>
      <span aria-live="polite" className="min-w-[26px] text-center font-bold">
        {valor}
      </span>
      <Passo rotulo={rotulo('Mais')} parado={valor >= MAXIMO} aoTocar={() => aoMudar(valor + 1)}>
        +
      </Passo>
    </div>
  )
}
