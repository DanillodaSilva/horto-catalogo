import type { Cores } from '../api/tipos'

/** Brilho relativo da WCAG, de 0 a 1. Cor em #rrggbb. */
export function luminancia(cor: string) {
  const canal = (inicio: number) => {
    const valor = parseInt(cor.slice(inicio, inicio + 2), 16) / 255
    return valor <= 0.04045 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5)
}

/** Contraste da WCAG, de 1 a 21, sem arredondar. Cores em #rrggbb. */
export function contraste(cor: string, outra: string) {
  const a = luminancia(cor)
  const b = luminancia(outra)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** Entre texto, papel e abertura, a de maior contraste. No empate, vale essa ordem. */
export function textoSobre(cor: string, { texto, papel, abertura }: Cores) {
  return [papel, abertura].reduce(
    (melhor, outra) => (contraste(outra, cor) > contraste(melhor, cor) ? outra : melhor),
    texto,
  )
}

/** Em todos os pares: as mesmas cores servem a título e a texto comum. */
export const CONTRASTE_MINIMO = 4.5

/** As cores que deixam algum texto difícil de ler. Vazio: pode salvar. O servidor usa a mesma conta. */
export function avaliarLeitura(cores: Cores): Partial<Record<keyof Cores, 'ruim'>> {
  const { fundo, papel, faixa, botao, preco, texto, abertura } = cores
  const pares: [keyof Cores, number][] = [
    ['texto', Math.min(contraste(texto, fundo), contraste(texto, papel))],
    ['faixa', contraste(textoSobre(faixa, cores), faixa)],
    ['botao', contraste(textoSobre(botao, cores), botao)],
    ['abertura', contraste(textoSobre(abertura, cores), abertura)],
    ['preco', contraste(preco, papel)],
  ]
  return Object.fromEntries(
    pares.filter(([, valor]) => valor < CONTRASTE_MINIMO).map(([cor]) => [cor, 'ruim' as const]),
  )
}
