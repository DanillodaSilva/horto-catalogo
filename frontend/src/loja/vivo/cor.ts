/** "#claro/#escuro" vira o par do degradê. Uma cor só vale para os dois. */
export function parDeCores(cor: string): readonly [string, string] {
  const [clara = '#ffffff', escura = clara] = cor.split('/')
  return [clara, escura]
}
