import { formatarPreco } from '../util/preco'

/** Preço que, com a letra muito aumentada, quebra depois de "R$" em vez de ser cortado. */
export function Preco({ centavos }: { centavos: number }) {
  const [moeda, valor] = formatarPreco(centavos).split('\u00a0')
  return (
    <>
      {moeda}
      {'\u00a0'}
      <wbr />
      {valor}
    </>
  )
}
