import type { ClubeEntrada, ClubePainel, ClubeTamanho, TamanhoDoClube } from '../api/tipos'
import { z } from '../config/zod'
import { lerPreco, precoNoCampo } from '../util/preco'

export const TAMANHOS: readonly { id: TamanhoDoClube; titulo: string; nome: string }[] = [
  { id: 'P', titulo: 'Tamanho pequeno', nome: 'Pequena' },
  { id: 'M', titulo: 'Tamanho médio', nome: 'Média' },
  { id: 'G', titulo: 'Tamanho grande', nome: 'Grande' },
]

const tamanho = z.object({
  oferecer: z.boolean(),
  nome: z.string(),
  apoio: z.string(),
  preco: z.string(),
})
export type TamanhoNoFormulario = z.infer<typeof tamanho>

function lerDesconto(texto: string) {
  const limpo = texto.trim()
  return /^\d{1,2}$/.test(limpo) && Number(limpo) <= 30 ? Number(limpo) : null
}

function lerPrecoDaEntrega(texto: string) {
  const centavos = lerPreco(texto)
  return centavos !== null && centavos >= 100 && centavos <= 200_000 ? centavos : null
}

const formulario = z.object({
  ativo: z.boolean(),
  descontoSemanal: z.string(),
  descontoQuinzenal: z.string(),
  P: tamanho,
  M: tamanho,
  G: tamanho,
})
export type ClubeNoFormulario = z.infer<typeof formulario>

/** Tudo em um lugar só, para mostrar todos os erros de uma vez. */
export const esquemaDoClube = formulario.transform((valores, contexto) => {
  const recusar = (path: string[], message: string) =>
    contexto.addIssue({ code: 'custom', path, message })

  const descontoSemanal = lerDesconto(valores.descontoSemanal)
  const descontoQuinzenal = lerDesconto(valores.descontoQuinzenal)
  if (descontoSemanal === null) recusar(['descontoSemanal'], 'Use um número de 0 a 30.')
  if (descontoQuinzenal === null) recusar(['descontoQuinzenal'], 'Use um número de 0 a 30.')

  const tamanhos: ClubeTamanho[] = []
  for (const { id } of TAMANHOS) {
    const { oferecer, nome, apoio, preco } = valores[id]
    if (!oferecer) continue
    const precoCentavos = lerPrecoDaEntrega(preco)
    if (!nome.trim()) recusar([id, 'nome'], 'Escreva o nome.')
    if (precoCentavos === null) {
      recusar([id, 'preco'], 'Escreva um preço entre R$ 1,00 e R$ 2.000,00.')
    } else {
      tamanhos.push({ tamanho: id, nome: nome.trim(), apoio: apoio.trim() || null, precoCentavos })
    }
  }
  if (valores.ativo && !TAMANHOS.some(({ id }) => valores[id].oferecer)) {
    recusar(['ativo'], 'Ofereça pelo menos um tamanho para ligar.')
  }
  return {
    ativo: valores.ativo,
    descontoSemanal: descontoSemanal ?? 0,
    descontoQuinzenal: descontoQuinzenal ?? 0,
    tamanhos,
  } satisfies Omit<ClubeEntrada, 'versao'>
})

export function valoresDoClube(clube: ClubePainel): ClubeNoFormulario {
  const doTamanho = (id: TamanhoDoClube): TamanhoNoFormulario => {
    const salvo = clube.tamanhos.find((um) => um.tamanho === id)
    return {
      oferecer: !!salvo,
      nome: salvo?.nome ?? TAMANHOS.find((um) => um.id === id)?.nome ?? '',
      apoio: salvo?.apoio ?? '',
      preco: salvo ? precoNoCampo(salvo.precoCentavos) : '',
    }
  }
  return {
    ativo: clube.ativo,
    descontoSemanal: String(clube.descontoSemanal),
    descontoQuinzenal: String(clube.descontoQuinzenal),
    P: doTamanho('P'),
    M: doTamanho('M'),
    G: doTamanho('G'),
  }
}

/** O que já dá para calcular enquanto a pessoa escreve. */
export function ofertaEscrita(valores: ClubeNoFormulario) {
  return {
    descontoSemanal: lerDesconto(valores.descontoSemanal) ?? 0,
    descontoQuinzenal: lerDesconto(valores.descontoQuinzenal) ?? 0,
    tamanhos: TAMANHOS.flatMap(({ id, nome }): ClubeTamanho[] => {
      const escrito = valores[id]
      const precoCentavos = lerPrecoDaEntrega(escrito.preco)
      if (!escrito.oferecer || precoCentavos === null) return []
      return [{ tamanho: id, nome: escrito.nome.trim() || nome, apoio: null, precoCentavos }]
    }),
  }
}

/** "tamanhos[1].nome", na ordem em que foram enviados, vira "G.nome". */
export function camposDaRecusa(campos: Record<string, string>, tamanhos: readonly ClubeTamanho[]) {
  return Object.fromEntries(
    Object.entries(campos).map(([campo, mensagem]) => {
      const [, indice, parte] = /^tamanhos\[(\d+)\]\.(nome|apoio|precoCentavos)$/.exec(campo) ?? []
      const id = tamanhos[Number(indice)]?.tamanho
      return [id && parte ? `${id}.${parte}` : campo, mensagem]
    }),
  )
}
