/** ["a", "b", "c"] vira "a, b e c". */
export function juntar(itens: readonly string[]) {
  if (itens.length < 2) return itens[0] ?? ''
  return `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`
}

/** contar(1, 'produto', 'produtos') vira "1 produto". */
export function contar(quantos: number, um: string, varios: string) {
  return `${quantos} ${quantos === 1 ? um : varios}`
}

/** Sem acento e em minúsculas, para busca. */
export function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
}

/** O endereço como aparece na tela. Ao copiar, usar o original. */
export function semHttps(endereco: string) {
  return endereco.replace(/^https?:\/\//, '').replace(/\/$/, '')
}
