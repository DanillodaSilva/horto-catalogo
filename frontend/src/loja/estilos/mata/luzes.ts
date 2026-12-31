/** As contas do controle de luz, sem tela. `posicao` anda de 0 (escuro) a 3 (sol o dia todo). */

export const FIM = 3
const RAIO_DA_BOLA = 23
/** Quanto passa do meio entre duas posições antes de trocar as plantas. */
const FOLGA = 0.1
/** Daqui em diante o texto escuro tem mais contraste que o branco. */
const TEXTO_ESCURO = 1.6

export const TOQUE_MS = 350

export const limitar = (valor: number, minimo: number, maximo: number) =>
  Math.min(maximo, Math.max(minimo, valor))

/** O que cada camada mostra em cada ponto do caminho (docs/design.md, 11.3). */
export function desenhar(posicao: number) {
  const t = limitar(posicao / FIM, 0, 1)
  const faixa = (de: number, ate: number) => limitar((t - de) / (ate - de), 0, 1)
  const lua = 1 - faixa(0.15, 0.55)
  const raios = faixa(0.5, 0.85)
  const quente = faixa(0.25, 1)
  return {
    lua,
    subidaDaLua: 30 * (1 - lua),
    frio: 0.35 * (1 - faixa(0, 0.45)),
    sol: faixa(0.1, 0.4),
    desvioDoSol: 70 * (1 - faixa(0.1, 0.6)),
    amarelo: faixa(0.45, 0.9),
    raios,
    escalaDosRaios: 0.6 + 0.4 * raios,
    giroDosRaios: 30 * raios,
    quente,
    escalaDoQuente: 0.5 + 0.5 * quente,
    /** Do mais escuro ao mais claro, um por cima do outro. */
    fundos: [0, 1, 2, 3].map((indice) => limitar(posicao - (indice - 1), 0, 1)),
    textoEscuro: posicao >= TEXTO_ESCURO,
  }
}

/** Em que posição a bola fica com o centro neste ponto da linha. */
export function posicaoNoPonto(x: number, largura: number) {
  const caminho = largura - 2 * RAIO_DA_BOLA
  return caminho > 0 ? limitar(((x - RAIO_DA_BOLA) / caminho) * FIM, 0, FIM) : 0
}

export function pontoDaPosicao(posicao: number, largura: number) {
  return RAIO_DA_BOLA + ((largura - 2 * RAIO_DA_BOLA) * posicao) / FIM
}

export const estaNaBola = (distancia: number) => Math.abs(distancia) <= RAIO_DA_BOLA

/** Só troca de vizinha ao passar do meio com folga: parada na fronteira, a bola não faz piscar. */
export function lugarComFolga(lugares: readonly number[], atual: number, posicao: number): number {
  let indice = lugares.indexOf(atual)
  const meio = (outro: number) => ((lugares[indice] ?? 0) + (lugares[outro] ?? 0)) / 2
  while (indice < lugares.length - 1 && posicao > meio(indice + 1) + FOLGA) indice++
  while (indice > 0 && posicao < meio(indice - 1) - FOLGA) indice--
  return lugares[indice] ?? atual
}

/** Um ajuste pequeno não se arrasta. */
export const duracaoAoSoltar = (distancia: number) => Math.min(TOQUE_MS, 160 + 380 * Math.abs(distancia))

/** Parte do caminho que ainda falta, com freio suave no fim. */
export const quantoFalta = (tempo: number, duracao: number) =>
  duracao > 0 ? (1 - Math.min(1, tempo / duracao)) ** 3 : 0
