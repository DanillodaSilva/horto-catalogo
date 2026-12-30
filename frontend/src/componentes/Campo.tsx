import { type ComponentProps, type ReactNode, useId, useState } from 'react'
import { classes, estiloDoCampo } from './estilos'

interface Comum {
  rotulo: string
  erro?: string | null
  /** Texto de ajuda embaixo do campo. */
  apoio?: ReactNode
}

interface Ligacao {
  id: string
  'aria-invalid': true | undefined
  'aria-describedby': string | undefined
}

function Moldura({
  rotulo,
  erro,
  apoio,
  id,
  children,
}: Comum & { id: string | undefined; children: (ligacao: Ligacao) => ReactNode }) {
  const idGerado = useId()
  const idDoCampo = id ?? idGerado
  const idDoErro = `${idDoCampo}-erro`
  const idDoApoio = `${idDoCampo}-apoio`
  const descricao = classes(erro && idDoErro, apoio != null && idDoApoio)
  return (
    <div className="grid content-start gap-[7px]">
      <label htmlFor={idDoCampo} className="font-bold">
        {rotulo}
      </label>
      {children({
        id: idDoCampo,
        'aria-invalid': erro ? true : undefined,
        'aria-describedby': descricao || undefined,
      })}
      {erro && (
        <p id={idDoErro} className="text-mini font-semibold text-erro">
          {erro}
        </p>
      )}
      {apoio != null && (
        <p id={idDoApoio} className="text-apoio text-suave wrap-anywhere">
          {apoio}
        </p>
      )}
    </div>
  )
}

/** Aceita direto o {...register('nome')} do React Hook Form. */
export function Campo({
  rotulo,
  erro,
  apoio,
  id,
  className,
  ...resto
}: Comum & ComponentProps<'input'>) {
  return (
    <Moldura rotulo={rotulo} erro={erro} apoio={apoio} id={id}>
      {(ligacao) => <input className={classes(estiloDoCampo, className)} {...resto} {...ligacao} />}
    </Moldura>
  )
}

export function Area({
  rotulo,
  erro,
  apoio,
  id,
  className,
  ...resto
}: Comum & ComponentProps<'textarea'>) {
  return (
    <Moldura rotulo={rotulo} erro={erro} apoio={apoio} id={id}>
      {(ligacao) => (
        <textarea
          className={classes(estiloDoCampo, 'resize-y', className)}
          {...resto}
          {...ligacao}
        />
      )}
    </Moldura>
  )
}

export function Selecao<T extends string>({
  rotulo,
  erro,
  apoio,
  id,
  className,
  opcoes,
  ...resto
}: Comum &
  Omit<ComponentProps<'select'>, 'children'> & {
    opcoes: readonly { valor: T; rotulo: string }[]
  }) {
  return (
    <Moldura rotulo={rotulo} erro={erro} apoio={apoio} id={id}>
      {(ligacao) => (
        <select className={classes(estiloDoCampo, className)} {...resto} {...ligacao}>
          {opcoes.map((opcao) => (
            <option key={opcao.valor} value={opcao.valor}>
              {opcao.rotulo}
            </option>
          ))}
        </select>
      )}
    </Moldura>
  )
}

/** Senha com "Mostrar" e "Ocultar". Informar autoComplete: current-password ou new-password. */
export function CampoSenha({
  rotulo,
  erro,
  apoio,
  id,
  ...resto
}: Comum & Omit<ComponentProps<'input'>, 'type' | 'className'>) {
  const [visivel, setVisivel] = useState(false)
  return (
    <Moldura rotulo={rotulo} erro={erro} apoio={apoio} id={id}>
      {(ligacao) => (
        <div className="relative">
          <input
            className={classes(estiloDoCampo, 'pr-24')}
            autoCapitalize="none"
            spellCheck={false}
            {...resto}
            {...ligacao}
            type={visivel ? 'text' : 'password'}
          />
          <button
            type="button"
            className="absolute inset-y-0 right-0 min-w-11 px-[15px] font-bold text-preco underline underline-offset-4"
            aria-label={`${visivel ? 'Ocultar' : 'Mostrar'}: ${rotulo}`}
            aria-controls={ligacao.id}
            onClick={() => setVisivel(!visivel)}
          >
            {visivel ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      )}
    </Moldura>
  )
}

/** Busca sem rótulo visível, como na tela aprovada: o texto vai no placeholder e no aria-label. */
export function Busca({
  rotulo,
  valor,
  aoMudar,
}: {
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
}) {
  return (
    <input
      type="search"
      className={estiloDoCampo}
      placeholder={rotulo}
      aria-label={rotulo}
      value={valor}
      onChange={(evento) => aoMudar(evento.target.value)}
    />
  )
}
