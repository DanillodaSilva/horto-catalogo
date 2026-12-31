import { estiloDoChip, fileiraDeChips } from './estilos'

/** Filtro. Abas do painel são links: usar estiloDoChip com aria-current="page". */
export function Chips<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
}: {
  rotulo: string
  opcoes: readonly { valor: T; rotulo: string }[]
  valor: T
  aoMudar: (valor: T) => void
}) {
  return (
    <div role="group" aria-label={rotulo} className={fileiraDeChips}>
      {opcoes.map((opcao) => (
        <button
          key={opcao.valor}
          type="button"
          className={estiloDoChip}
          aria-pressed={opcao.valor === valor}
          onClick={() => aoMudar(opcao.valor)}
        >
          {opcao.rotulo}
        </button>
      ))}
    </div>
  )
}
