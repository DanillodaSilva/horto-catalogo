/** Só os dígitos, sem o 55 de quem colou o número com o código do país. */
export function digitosDoTelefone(texto: string) {
  const digitos = texto.replace(/\D/g, '')
  return digitos.length > 11 && digitos.startsWith('55') ? digitos.slice(2) : digitos
}

/** "11900000000" vira "(11) 90000-0000", acompanhando quem digita. */
export function mascaraDoTelefone(texto: string) {
  const numero = digitosDoTelefone(texto).slice(0, 11)
  const ddd = numero.slice(0, 2)
  if (numero.length < 3) return numero
  const corte = numero.length > 10 ? 7 : 6
  const fim = numero.slice(corte)
  return `(${ddd}) ${numero.slice(2, corte)}${fim && `-${fim}`}`
}

export function telefoneCompleto(texto: string) {
  const { length } = digitosDoTelefone(texto)
  return length === 10 || length === 11
}
