import type { Cores, HortoDados, Letra, Modelo, Visual } from '../api/tipos'
import { z } from '../config/zod'
import { linkDoPainel } from '../config/enderecos'
import { erroDoSlug } from '../util/slug'
import { formatarWhatsapp, lerWhatsapp } from '../util/whatsapp'

const opcional = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo, `Use até ${maximo} caracteres.`)
    .transform((texto) => texto || null)

const camposDaLoja = {
  nome: z.string().trim().min(1, 'Escreva o nome do horto.').max(50, 'Use até 50 caracteres.'),
  cidade: opcional(50),
  whatsapp: z.string().transform((texto, contexto) => {
    const numero = lerWhatsapp(texto)
    if (numero) return numero
    contexto.addIssue({ code: 'custom', message: 'Coloque o número com DDD.' })
    return z.NEVER
  }),
  email: z.string().trim().max(160, 'Coloque um e-mail válido.').pipe(z.email('Coloque um e-mail válido.')),
}

export const esquemaDosDados = z.object(camposDaLoja)

/** Uma a uma: o servidor recusa campo a mais. */
export function corpoDasCores(cores: Cores): Cores {
  const { fundo, papel, faixa, botao, preco, texto, contorno, abertura } = cores
  return { fundo, papel, faixa, botao, preco, texto, contorno, abertura }
}

export const esquemaDoHortoNovo = z.object({
  ...camposDaLoja,
  slug: z.string().superRefine((slug, contexto) => {
    const message = erroDoSlug(slug)
    if (message) contexto.addIssue({ code: 'custom', message })
  }),
  modelo: z.custom<Modelo>(),
})

export const CAMPOS_DA_LOJA = {
  nome: 'nome',
  cidade: 'cidade',
  whatsapp: 'whatsapp',
  email: 'email',
} as const

export function valoresDosDados(horto?: HortoDados) {
  return {
    nome: horto?.nome ?? '',
    cidade: horto?.cidade ?? '',
    whatsapp: horto ? formatarWhatsapp(horto.whatsapp) : '',
    email: horto?.email ?? '',
  }
}

export const esquemaDoVisual = z.object({
  modelo: z.custom<Modelo>(),
  cores: z.custom<Cores>(),
  letra: z.custom<Letra>(),
  cantos: z.number(),
  capaId: z.string().nullable(),
  logoId: z.string().nullable(),
  frase: z
    .string()
    .trim()
    .min(1, 'Escreva uma frase de abertura.')
    .max(60, 'Use até 60 caracteres.'),
  apoio: opcional(120),
  sobre: opcional(300),
})

export function valoresDoVisual(visual: Visual) {
  const { modelo, cores, letra, cantos, capaId, logoId, frase, apoio, sobre } = visual
  return { modelo, cores, letra, cantos, capaId, logoId, frase, apoio: apoio ?? '', sobre: sobre ?? '' }
}

/** Mensagem que o dono do sistema manda para o horto. */
export function textoDoAcesso(
  horto: { nome: string; email: string; endereco: string },
  senha: string,
) {
  return [
    `Acesso do ${horto.nome}`,
    '',
    `Painel: ${new URL(linkDoPainel(), location.origin).href.replace(/\/$/, '')}`,
    `Login: ${horto.email}`,
    `Senha provisória: ${senha}`,
    '',
    `Link da loja: ${horto.endereco}`,
    'No primeiro acesso, o sistema pede uma senha nova.',
  ].join('\n')
}
