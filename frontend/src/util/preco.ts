const formato = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const formatoSemMoeda = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 })

/** "R$ 1.249,90", com espaço que não quebra. Na mensagem do WhatsApp, usar precoNaMensagem. */
export function formatarPreco(centavos: number) {
  return formato.format(centavos / 100)
}

/** Igual, com espaço comum depois de "R$". */
export function precoNaMensagem(centavos: number) {
  return formatarPreco(centavos).replaceAll('\u00a0', ' ')
}

/** "89,90": o que o campo mostra ao editar. */
export function precoNoCampo(centavos: number) {
  return formatoSemMoeda.format(centavos / 100)
}

export const PRECO_MAXIMO_CENTAVOS = 999_999

/**
 * Lê "89,90", "1.249,90", "1249,90", "89" e "R$ 89,90". Devolve centavos ou null.
 * Ponto só vale como separador de milhar: "89.90" é recusado, não vira 8.990.
 * O limite de R$ 9.999,99 é conferido na tela, que tem um texto próprio para ele.
 */
export function lerPreco(texto: string): number | null {
  const limpo = texto.replace(/^\s*R\$/i, '').trim()
  const partes = /^(\d{1,3}(?:\.\d{3})+|\d{1,9})(?:,(\d{1,2}))?$/.exec(limpo)
  if (!partes?.[1]) return null
  const reais = Number(partes[1].replaceAll('.', ''))
  const centavos = reais * 100 + Number((partes[2] ?? '').padEnd(2, '0'))
  return centavos > 0 ? centavos : null
}
