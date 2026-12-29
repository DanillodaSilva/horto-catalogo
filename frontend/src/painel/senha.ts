import { z } from '../config/zod'

const bytes = (texto: string) => new TextEncoder().encode(texto).length

export const esquemaDaSenha = z
  .object({
    senhaAtual: z.string().min(1, 'Escreva a senha.'),
    senhaNova: z
      .string()
      .min(1, { error: 'Escreva a senha.', abort: true })
      .refine((senha) => [...senha].length >= 10, {
        error: 'Use pelo menos 10 caracteres.',
        abort: true,
      })
      .refine((senha) => bytes(senha) <= 72, 'Essa senha é longa demais. Use uma menor.'),
    repetida: z.string().min(1, 'Escreva a senha.'),
  })
  .superRefine(({ senhaAtual, senhaNova, repetida }, contexto) => {
    const recusar = (campo: string, message: string) =>
      contexto.addIssue({ code: 'custom', path: [campo], message })
    if (senhaNova === senhaAtual) recusar('senhaNova', 'Escolha uma senha diferente da atual.')
    if (repetida !== senhaNova) recusar('repetida', 'As duas senhas não são iguais.')
  })
