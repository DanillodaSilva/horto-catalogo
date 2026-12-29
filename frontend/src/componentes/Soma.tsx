import { formatarPreco } from '../util/preco'

export function Soma({ centavos }: { centavos: number }) {
  return (
    <p className="flex max-w-none items-baseline justify-between gap-3 text-[18px]">
      Total <b className="text-total">{formatarPreco(centavos)}</b>
    </p>
  )
}
