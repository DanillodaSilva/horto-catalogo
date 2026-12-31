/** Sai do site na mesma aba. Separado para os testes não navegarem de verdade. */
export function irPara(endereco: string) {
  location.assign(endereco)
}
