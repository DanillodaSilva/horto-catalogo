import { type ReactNode, useId } from 'react'
import type { Cores, Modelo } from '../api/tipos'
import { classes } from '../componentes/estilos'
import { combinacaoDasCores, COMBINACOES } from '../tema/combinacoes'
import { MODELOS } from '../tema/modelos'

function Cartao({
  grupo,
  nome,
  marcado,
  aoMarcar,
  children,
}: {
  grupo: string
  nome: string
  marcado: boolean
  aoMarcar: () => void
  children: ReactNode
}) {
  return (
    <label className="relative">
      <input
        type="radio"
        name={grupo}
        checked={marcado}
        onChange={aoMarcar}
        className="peer absolute inset-0 size-full opacity-0"
      />
      <span
        className={classes(
          'grid h-full content-start justify-items-center gap-[7px] rounded-loja border border-linha px-1 py-2.5 text-center text-apoio leading-tight',
          'peer-checked:border-preco peer-checked:font-bold peer-checked:shadow-[inset_0_0_0_1px_var(--preco)]',
          'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-preco',
        )}
      >
        {children}
        {nome}
      </span>
    </label>
  )
}

export function EscolhaDeModelo({
  valor,
  aoMudar,
}: {
  valor: Modelo
  aoMudar: (modelo: Modelo) => void
}) {
  const grupo = useId()
  return (
    <fieldset>
      <legend className="mb-[7px] font-bold">Modelo da página</legend>
      <div className="grid grid-cols-3 gap-2">
        {MODELOS.map(({ id, nome, desenho }) => (
          <Cartao
            key={id}
            grupo={grupo}
            nome={nome}
            marcado={id === valor}
            aoMarcar={() => aoMudar(id)}
          >
            <svg viewBox="0 0 62 62" aria-hidden="true" className="size-[62px] fill-contorno">
              <path d={desenho} />
            </svg>
          </Cartao>
        ))}
      </div>
    </fieldset>
  )
}

const NA_TIRA = ['faixa', 'botao', 'preco', 'texto'] as const

/** Com uma cor mexida à mão, nenhuma fica marcada. */
export function EscolhaDeCores({
  titulo,
  valor,
  aoMudar,
}: {
  titulo: string
  valor: Cores
  aoMudar: (cores: Cores) => void
}) {
  const grupo = useId()
  const atual = combinacaoDasCores(valor)
  return (
    <fieldset>
      <legend className="mb-[7px] font-bold">{titulo}</legend>
      <div className="grid grid-cols-4 gap-2">
        {COMBINACOES.map(({ id, nome, cores }) => (
          <Cartao
            key={id}
            grupo={grupo}
            nome={nome}
            marcado={id === atual?.id}
            aoMarcar={() => aoMudar(cores)}
          >
            <span aria-hidden="true" className="flex h-[30px] w-[84%] overflow-hidden rounded-[8px]">
              {NA_TIRA.map((cor) => (
                <span key={cor} className="flex-1" style={{ backgroundColor: cores[cor] }} />
              ))}
            </span>
          </Cartao>
        ))}
      </div>
    </fieldset>
  )
}
