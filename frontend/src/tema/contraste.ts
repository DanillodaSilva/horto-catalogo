import type { Cores } from '../api/tipos'

function luminancia(cor: string) {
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

/** Texto ou papel, o que tiver mais contraste com o botão. Empate: texto. */
export function corDoTextoDoBotao({ texto, papel, botao }: Cores) {
  return contraste(papel, botao) > contraste(texto, botao) ? papel : texto
}

const BOM = 4.5
const MINIMO = 3

export interface Leitura {
  /** `ruim` não deixa salvar. */
  nivel: 'boa' | 'dificil' | 'ruim'
  /** Pares abaixo do limite do nível: "textos", "botões", "preços". */
  pares: string[]
  /** Cores a escurecer, com o nome do editor: "Textos", "Botões", "Preços". */
  escurecer: string[]
}

export function avaliarLeitura(cores: Cores): Leitura {
  const pares = [
    { par: 'textos', cor: 'Textos', valor: contraste(cores.texto, cores.fundo) },
    { par: 'botões', cor: 'Botões', valor: contraste(corDoTextoDoBotao(cores), cores.botao) },
    { par: 'preços', cor: 'Preços', valor: contraste(cores.preco, cores.papel) },
  ]
  const abaixo = (limite: number) => pares.filter(({ valor }) => valor < limite)
  const ruins = abaixo(MINIMO)
  const dificeis = abaixo(BOM)
  const marcados = ruins.length > 0 ? ruins : dificeis
  return {
    nivel: ruins.length > 0 ? 'ruim' : dificeis.length > 0 ? 'dificil' : 'boa',
    pares: marcados.map(({ par }) => par),
    escurecer: marcados.map(({ cor }) => cor),
  }
}
