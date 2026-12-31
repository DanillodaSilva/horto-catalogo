import { MAXIMO_DE_UNIDADES } from '../lista'

/** De 1 a 20. Com `aoTirar`, "−" em 1 tira o item. */
export function Quantidade({
  valor,
  produto,
  aoMudar,
  aoTirar,
}: {
  valor: number
  /** Na sacola, para distinguir os botões: "Mais um: {produto}". */
  produto?: string
  aoMudar(valor: number): void
  aoTirar?(): void
}) {
  const nome = (texto: string) => (produto ? `${texto}: ${produto}` : texto)
  const tira = valor <= 1 && aoTirar !== undefined
  const semMenos = valor <= 1 && !tira
  const semMais = valor >= MAXIMO_DE_UNIDADES
  // aria-disabled em vez de disabled: o foco do teclado não se perde ao chegar no limite.
  return (
    <div className="quantidade">
      <button
        type="button"
        aria-label={nome(tira ? 'Tirar' : 'Menos um')}
        aria-disabled={semMenos || undefined}
        onClick={() => {
          if (tira) aoTirar()
          else if (!semMenos) aoMudar(valor - 1)
        }}
      >
        <span aria-hidden="true">−</span>
      </button>
      <b aria-live="polite">{valor}</b>
      <button
        type="button"
        aria-label={nome('Mais um')}
        aria-disabled={semMais || undefined}
        onClick={() => {
          if (!semMais) aoMudar(valor + 1)
        }}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  )
}
