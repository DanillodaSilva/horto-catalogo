import { type ReactNode, useId } from 'react'
import { classes } from './estilos'

interface Opcao<T extends string> {
  valor: T
  rotulo: ReactNode
  /** Quando o rótulo é abreviado: "segunda" para "Seg". */
  nome?: string
}

interface Comum<T extends string> {
  titulo: string
  /** Ajuda embaixo das opções. */
  apoio?: string
  opcoes: readonly Opcao<T>[]
  erro?: string | null
}

interface Marcacao<T extends string> {
  tipo: 'radio' | 'checkbox'
  marcada: (valor: T) => boolean
  aoMarcar: (valor: T, marcada: boolean) => void
}

function Grupo<T extends string>({
  titulo,
  apoio,
  opcoes,
  erro,
  tipo,
  marcada,
  aoMarcar,
}: Comum<T> & Marcacao<T>) {
  const id = useId()
  return (
    <fieldset aria-describedby={classes(erro && `${id}-erro`, apoio && `${id}-apoio`) || undefined}>
      <legend className="mb-[7px] font-bold">{titulo}</legend>
      <div className="flex flex-wrap gap-2">
        {opcoes.map((opcao) => (
          <label key={opcao.valor} className="relative">
            <input
              type={tipo}
              name={id}
              value={opcao.valor}
              checked={marcada(opcao.valor)}
              aria-label={opcao.nome}
              aria-invalid={erro ? true : undefined}
              onChange={(evento) => aoMarcar(opcao.valor, evento.target.checked)}
              className="peer absolute inset-0 size-full opacity-0"
            />
            <span
              className={classes(
                'grid min-h-[46px] place-items-center rounded-loja border-[1.5px] border-contorno bg-papel px-4 py-[5px] text-center leading-tight',
                'peer-checked:border-botao peer-checked:bg-botao peer-checked:font-bold peer-checked:text-texto-botao',
                'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-preco',
              )}
            >
              {opcao.rotulo}
            </span>
          </label>
        ))}
      </div>
      {erro && (
        <p id={`${id}-erro`} className="mt-[7px] text-mini font-semibold text-erro">
          {erro}
        </p>
      )}
      {apoio && (
        <p id={`${id}-apoio`} className="mt-[7px] text-apoio text-suave">
          {apoio}
        </p>
      )}
    </fieldset>
  )
}

/** Uma escolha só. `valor` null: nenhuma marcada. */
export function Opcoes<T extends string>({
  valor,
  aoMudar,
  ...comum
}: Comum<T> & { valor: T | null; aoMudar: (valor: T) => void }) {
  return (
    <Grupo
      {...comum}
      tipo="radio"
      marcada={(opcao) => opcao === valor}
      aoMarcar={(opcao) => aoMudar(opcao)}
    />
  )
}

/** Várias escolhas. Devolve na ordem das opções. */
export function OpcoesDeMarcar<T extends string>({
  valores,
  aoMudar,
  ...comum
}: Comum<T> & { valores: readonly T[]; aoMudar: (valores: T[]) => void }) {
  return (
    <Grupo
      {...comum}
      tipo="checkbox"
      marcada={(opcao) => valores.includes(opcao)}
      aoMarcar={(mudada, marcada) =>
        aoMudar(
          comum.opcoes
            .map((opcao) => opcao.valor)
            .filter((opcao) => (opcao === mudada ? marcada : valores.includes(opcao))),
        )
      }
    />
  )
}
