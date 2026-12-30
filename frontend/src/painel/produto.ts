import type { Categoria, CorDaFlor, Luz, Ocasiao, ProdutoEntrada, ProdutoPainel } from '../api/tipos'
import { z } from '../config/zod'
import { lerPreco, PRECO_MAXIMO_CENTAVOS, precoNoCampo } from '../util/preco'

const opcional = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo, `Use até ${maximo} caracteres.`)
    .transform((texto) => texto || null)

export const esquemaDoProduto = z
  .object({
    nome: z.string().trim().min(1, 'Escreva o nome do produto.').max(60, 'Use até 60 caracteres.'),
    preco: z.string().transform((texto, contexto) => {
      const centavos = lerPreco(texto)
      if (centavos !== null && centavos <= PRECO_MAXIMO_CENTAVOS) return centavos
      contexto.addIssue({
        code: 'custom',
        message:
          centavos === null
            ? 'Coloque um preço maior que zero, como 89,90.'
            : 'O preço vai até R$ 9.999,99.',
      })
      return z.NEVER
    }),
    categoria: z.custom<Categoria>(),
    descricao: opcional(300),
    tamanho: opcional(40),
    cuidados: opcional(120),
    fotoId: z.string().nullable(),
    ocasioes: z.custom<Ocasiao[]>(),
    luz: z.custom<Luz[]>(),
    cor: z.custom<CorDaFlor | null>(),
  })
  .transform(({ preco, ...resto }) => corpoDoProduto({ ...resto, precoCentavos: preco }))

/** Campo a campo: o servidor recusa qualquer um a mais. */
export function corpoDoProduto(produto: ProdutoEntrada): ProdutoEntrada {
  return {
    nome: produto.nome,
    categoria: produto.categoria,
    precoCentavos: produto.precoCentavos,
    descricao: produto.descricao,
    tamanho: produto.tamanho,
    cuidados: produto.cuidados,
    fotoId: produto.fotoId,
    ocasioes: produto.ocasioes,
    luz: produto.luz,
    cor: produto.cor,
  }
}

/** O que os campos mostram. Sem produto, o formulário em branco. */
export function valoresDoProduto(produto?: ProdutoPainel) {
  return {
    nome: produto?.nome ?? '',
    preco: produto ? precoNoCampo(produto.precoCentavos) : '',
    categoria: produto?.categoria ?? ('BUQUES' as Categoria),
    descricao: produto?.descricao ?? '',
    tamanho: produto?.tamanho ?? '',
    cuidados: produto?.cuidados ?? '',
    fotoId: produto?.fotoId ?? null,
    ocasioes: produto?.ocasioes ?? [],
    luz: produto?.luz ?? [],
    cor: produto?.cor ?? null,
  }
}
