/** "5500900000001" vira "(00) 90000-0001". */
export function formatarWhatsapp(numero: string) {
  const partes = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(numero)
  return partes ? `(${partes[1]}) ${partes[2]}-${partes[3]}` : numero
}

/** Aceita o número com ou sem 55 e com qualquer pontuação. Devolve "55DDDNÚMERO" ou null. */
export function lerWhatsapp(texto: string): string | null {
  const digitos = texto.replace(/\D/g, '')
  const completo = digitos.length === 10 || digitos.length === 11 ? `55${digitos}` : digitos
  return /^55\d{10,11}$/.test(completo) ? completo : null
}

export function linkDoWhatsapp(numero: string, mensagem?: string) {
  const endereco = `https://wa.me/${numero}`
  return mensagem ? `${endereco}?text=${encodeURIComponent(mensagem)}` : endereco
}
