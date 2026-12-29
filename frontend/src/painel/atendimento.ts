import type { Atendimento, DiaSemana } from '../api/tipos'
import { z } from '../config/zod'

export const esquemaDoAtendimento = z.object({
  diasSemana: z.array(z.custom<DiaSemana>()).min(1, 'Marque pelo menos um dia de trabalho.'),
  antecedenciaDias: z
    .string()
    .trim()
    .refine((texto) => /^\d{1,2}$/.test(texto) && Number(texto) <= 30, 'Use um número de 0 a 30.')
    .transform(Number),
  horaLimite: z.string().min(1, 'Escolha a hora limite.'),
  // Juntos em um campo só: o erro é dos dois.
  recebe: z
    .object({ retirada: z.boolean(), entrega: z.boolean() })
    .refine(({ retirada, entrega }) => retirada || entrega, {
      error: 'Deixe ligada a retirada, a entrega ou as duas.',
    }),
})

export function valoresDoAtendimento(atendimento: Atendimento) {
  return {
    diasSemana: atendimento.diasSemana,
    antecedenciaDias: String(atendimento.antecedenciaDias),
    horaLimite: atendimento.horaLimite.slice(0, 5),
    recebe: { retirada: atendimento.fazRetirada, entrega: atendimento.fazEntrega },
  }
}
