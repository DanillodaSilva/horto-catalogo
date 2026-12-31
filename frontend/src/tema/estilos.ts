import type { Cores, Modelo, Visual } from '../api/tipos'

/**
 * Padrões dos seis estilos (docs/contratos.md, "Modelos"). Só `loja/` e `admin/` importam:
 * o painel não conhece estilo nenhum, e `peso.mjs` falha se alcançar este arquivo.
 */
export interface EstiloDaLoja extends Pick<Visual, 'cores' | 'letra' | 'cantos'> {
  id: Modelo
  /** Como aparece ao criar o horto. */
  nome: string
  /** Nome das cores iniciais no editor. */
  combinacao: string
  /** Miniatura: atributo d de um path preenchido, em viewBox="0 0 62 62". */
  desenho: string
}

function cores(
  fundo: string,
  papel: string,
  faixa: string,
  botao: string,
  preco: string,
  texto: string,
  contorno: string,
  abertura: string,
): Cores {
  return { fundo, papel, faixa, botao, preco, texto, contorno, abertura }
}

const PETALA_DA_RODA = 'M31 31C22 24 22 6 31 3C40 6 40 24 31 31z'

export const ESTILOS: Record<Modelo, EstiloDaLoja> = {
  PETALA: {
    id: 'PETALA',
    nome: 'Romântico e escuro',
    combinacao: 'Vinho',
    cores: cores('#fff4f2', '#ffffff', '#ffd9d6', '#d81e5b', '#b31248', '#33111f', '#efcfcd', '#2b0c1a'),
    letra: 'ITALIANA',
    cantos: 18,
    desenho: 'M0 22h22v6H0zM0 32h18v4H0zM28 0h34v62H28z',
  },
  MATA: {
    id: 'MATA',
    nome: 'Mata e plantas',
    combinacao: 'Mata',
    cores: cores('#f3f6ea', '#ffffff', '#d5e6c4', '#2c7a3f', '#17552a', '#132a1b', '#d3dfc3', '#0c2417'),
    letra: 'QUICKSAND',
    cantos: 26,
    desenho: 'M0 0C18 8 22 40 0 62zM62 0C44 8 40 40 62 62zM22 26h18v5H22zM25 35h12v4H25z',
  },
  CORES: {
    id: 'CORES',
    nome: 'Colorido e alegre',
    combinacao: 'Sol',
    cores: cores('#fffaf0', '#ffffff', '#ffecb8', '#3a2100', '#3a2100', '#2a1b0c', '#ffe3a0', '#ffc62e'),
    letra: 'GILDA',
    cantos: 18,
    desenho: 'M0 20h22v6H0zM0 32a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 32a4 4 0 1 0 8 0a4 4 0 1 0-8 0M28 31a17 17 0 1 0 34 0a17 17 0 1 0-34 0',
  },
  TRACO: {
    id: 'TRACO',
    nome: 'Delicado e claro',
    combinacao: 'Céu',
    cores: cores('#fbfcfb', '#ffffff', '#dcebee', '#c53d1a', '#a9330f', '#16211d', '#d5dfdc', '#d9eef0'),
    letra: 'POIRET',
    cantos: 26,
    desenho: 'M0 6h62v2H0zM8 8h1v8H8zM30 8h1v14h-1zM52 8h1v6h-1zM1 23a7 7 0 0 1 15 0v24a7 7 0 0 1-15 0zM23 29a7 7 0 0 1 15 0v24a7 7 0 0 1-15 0zM45 21a7 7 0 0 1 15 0v22a7 7 0 0 1-15 0z',
  },
  NOITE: {
    id: 'NOITE',
    nome: 'Noite e neon',
    combinacao: 'Noite',
    cores: cores('#0e0d15', '#17151f', '#d6ff5a', '#ff4f8b', '#d6ff5a', '#f5f2ea', '#34303f', '#08070d'),
    letra: 'TILTNEON',
    cantos: 10,
    desenho: 'M0 0h30v30H0zM32 0h14v30H32zM48 0h14v30H48zM0 32h14v30H0zM16 32h14v30H16zM32 32h30v30H32z',
  },
  RODA: {
    id: 'RODA',
    nome: 'Divertido',
    combinacao: 'Chiclete',
    cores: cores('#fff5fa', '#ffffff', '#ffd3e4', '#d3165f', '#00563c', '#3a0a22', '#ffc3da', '#ff8fbe'),
    letra: 'SHRIKHAND',
    cantos: 26,
    desenho: `${PETALA_DA_RODA}M31 31C40 38 40 56 31 59C22 56 22 38 31 31zM31 31C24 40 6 40 3 31C6 22 24 22 31 31zM31 31C38 22 56 22 59 31C56 40 38 40 31 31z`,
  },
}

/** Na ordem em que aparecem para escolher. */
export const LISTA_DE_ESTILOS: readonly EstiloDaLoja[] = Object.values(ESTILOS)

export interface Combinacao {
  nome: string
  cores: Cores
}

/** As seis iniciais e mais três, na ordem do editor. */
export const COMBINACOES: readonly Combinacao[] = [
  ...LISTA_DE_ESTILOS.map(({ combinacao, cores }) => ({ nome: combinacao, cores })),
  {
    nome: 'Azul',
    cores: cores('#f5f6ff', '#ffffff', '#dfe3ff', '#2f3fb4', '#25338f', '#161a3a', '#c9cffa', '#2f3fb4'),
  },
  {
    nome: 'Rosa',
    cores: cores('#fff5f7', '#ffffff', '#ffdbe4', '#4c0f26', '#7a1f42', '#33101d', '#f7c9d6', '#f7a1b8'),
  },
  {
    nome: 'Creme',
    cores: cores('#fbf9f2', '#ffffff', '#f0ead9', '#2f3a1c', '#2f3a1c', '#23290f', '#ddd5bf', '#f0ead9'),
  },
]

/** Na ordem do editor de visual, com o nome que aparece na tela. */
export const NOMES_DAS_CORES: readonly { cor: keyof Cores; nome: string }[] = [
  { cor: 'fundo', nome: 'Fundo' },
  { cor: 'papel', nome: 'Cartões' },
  { cor: 'faixa', nome: 'Faixas' },
  { cor: 'botao', nome: 'Botões' },
  { cor: 'preco', nome: 'Botão com o mouse' },
  { cor: 'texto', nome: 'Textos' },
  { cor: 'contorno', nome: 'Divisórias' },
  { cor: 'abertura', nome: 'Abertura' },
]

/** A combinação com exatamente estas cores, se houver. */
export function combinacaoDasCores(cores: Cores): Combinacao | undefined {
  return COMBINACOES.find((combinacao) =>
    NOMES_DAS_CORES.every(({ cor }) => combinacao.cores[cor] === cores[cor].toLowerCase()),
  )
}
