import { zodResolver } from '@hookform/resolvers/zod'
import { type SyntheticEvent, useEffect, useRef, useState } from 'react'
import { type FieldValues, get, type Path, useForm } from 'react-hook-form'
import { camposDoErro } from '../api/erros'
import type { z } from '../config/zod'

/**
 * Base dos formulários do painel e do admin. O que foi digitado só sai daqui com sucesso ou por escolha da
 * pessoa: falha de rede, recusa do servidor e atualização em segundo plano não mexem nos campos.
 */
export function useFormulario<E extends FieldValues, S>({
  esquema,
  valores,
  versao,
  campos,
  enviar,
}: {
  esquema: z.ZodType<S, E>
  /** Os do servidor. Quando `versao` muda e nada foi mexido, os campos acompanham. */
  valores: E
  versao?: number
  /** Nome no servidor: nome aqui. O que não está na lista vira aviso acima do botão. */
  campos: Record<string, Path<E>>
  /** Recebe a versão dos dados que a pessoa estava vendo. */
  enviar: (dados: S, versao: number | undefined) => Promise<void>
}) {
  const formulario = useForm<E, unknown, S>({
    resolver: zodResolver(esquema),
    // Só na primeira vez; depois, reset() abaixo.
    defaultValues: valores as never,
    reValidateMode: 'onSubmit',
    shouldFocusError: false,
  })
  const { register, clearErrors, setError, handleSubmit, reset, formState } = formulario
  const { errors, isDirty, isSubmitting, submitCount } = formState
  const [falha, setFalha] = useState<unknown>(null)
  const erroDe = (nome: Path<E>) =>
    (get(errors, nome) as { message?: string } | undefined)?.message
  const ref = useRef<HTMLFormElement>(null)
  const versaoNaTela = useRef(versao)

  useEffect(() => {
    if (isDirty || versao === versaoNaTela.current) return
    versaoNaTela.current = versao
    reset(valores)
  }, [isDirty, versao, valores, reset])

  // Vale também para opções, chaves e campos recusados pelo servidor.
  useEffect(() => {
    if (submitCount) ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [submitCount])

  return {
    ...formulario,
    ref,
    falha,
    mudou: isDirty,
    ocupado: isSubmitting,
    erroDe,
    /** Liga o campo ao formulário, com a mensagem de erro, que some quando a pessoa digita. */
    campo: (nome: Path<E>) => ({
      ...register(nome, { onChange: () => clearErrors(nome) }),
      erro: erroDe(nome),
    }),
    /** Troca tudo pelos dados novos. */
    recomecar: (novos: E, novaVersao?: number) => {
      versaoNaTela.current = novaVersao
      setFalha(null)
      reset(novos)
    },
    aoEnviar: (evento: SyntheticEvent) =>
      handleSubmit(
        async (dados) => {
          setFalha(null)
          try {
            await enviar(dados, versaoNaTela.current)
          } catch (erro) {
            const recusados = Object.entries(camposDoErro(erro))
            for (const [nome, message] of recusados) {
              const aqui = campos[nome]
              if (aqui) setError(aqui, { message })
            }
            if (!recusados.length || recusados.some(([nome]) => !campos[nome])) setFalha(erro)
          }
        },
        () => setFalha(null),
      )(evento),
  }
}
