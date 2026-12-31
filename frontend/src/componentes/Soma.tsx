import { Preco } from './Preco'

export function Soma({ centavos }: { centavos: number }) {
  return (
    <p className="flex max-w-none flex-wrap items-baseline justify-between gap-3 text-[18px]">
      Total{' '}
      <b className="text-total">
        <Preco centavos={centavos} />
      </b>
    </p>
  )
}
