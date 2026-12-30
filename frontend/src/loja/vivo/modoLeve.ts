import { useContext } from 'react'
import { gravar, ler } from '../../util/armazenamento'
import { criarDeposito } from '../comum/deposito'
import { ContextoDaLoja } from '../comum/useLoja'

/**
 * `parado`: a pessoa pediu menos movimento, no aparelho ou no rodapé.
 * `leve`: aparelho ou internet fracos, ou quadros lentos medidos aqui. Vale até fechar a aba.
 */
export type Movimento = 'cheio' | 'leve' | 'parado'

const MINIMO_DE_QUADROS = 45
const JANELA_MS = 1000

function combina(consulta: string) {
  return typeof matchMedia === 'function' && matchMedia(consulta).matches
}

function aparelhoFraco() {
  const { connection, deviceMemory } = navigator as Navigator & {
    connection?: { saveData?: boolean }
    deviceMemory?: number
  }
  return (
    combina('(prefers-reduced-data: reduce)') ||
    connection?.saveData === true ||
    (deviceMemory !== undefined && deviceMemory <= 2)
  )
}

function lerEscolha(): 'ligado' | 'parado' | null {
  const gravada = ler('aba', 'movimento:v1')
  return gravada === 'ligado' || gravada === 'parado' ? gravada : null
}

const REDUZIDO = '(prefers-reduced-motion: reduce)'
let leve = ler('aba', 'leve:v1') === '1' || aparelhoFraco()
let escolha = lerEscolha()
let naLoja = false

function calcular(): Movimento {
  // A escolha no botão vence o aparelho, mas "ligado" não cancela o modo leve.
  const parado = escolha ? escolha === 'parado' : combina(REDUZIDO)
  return parado ? 'parado' : leve ? 'leve' : 'cheio'
}

const movimento = criarDeposito<Movimento>(calcular())

/** O CSS da loja só olha este atributo, nunca a preferência do aparelho. */
function escrever() {
  document.documentElement.dataset.movimento = movimento.agora()
}

/** Só o site chama, antes de montar. Na administração, a página de fora segue o aparelho. */
export function marcarMovimento(): void {
  naLoja = true
  escrever()
}

/** O enfeite do rodapé se mostra ao ligar; o que já estava na tela não entra de novo. */
function pularEntradas() {
  for (const animacao of document.getAnimations?.() ?? []) {
    const alvo = animacao.effect instanceof KeyframeEffect ? animacao.effect.target : null
    const acaba = animacao.effect?.getComputedTiming().endTime !== Infinity
    if (acaba && !alvo?.closest('.rodape')) animacao.finish()
  }
}

function atualizar() {
  const novo = calcular()
  const antes = movimento.agora()
  if (novo === antes) return
  movimento.trocar(novo)
  if (!naLoja) return
  escrever()
  // O que já corria não pode terminar sozinho depois de a pessoa pedir para parar.
  if (novo === 'parado') document.getAnimations?.().forEach((animacao) => animacao.cancel())
  else if (antes === 'parado') pularEntradas()
}

if (typeof matchMedia === 'function') matchMedia(REDUZIDO).addEventListener?.('change', atualizar)

export const movimentoAgora = movimento.agora
export const aoMudarMovimento = movimento.acompanhar

/** Na prévia da administração, sempre `parado`. */
export function useMovimento(): Movimento {
  const previa = useContext(ContextoDaLoja)?.previa
  const agora = movimento.useValor()
  return previa ? 'parado' : agora
}

/** O botão do rodapé. Vale até fechar a aba. */
export function escolherMovimento(nova: 'ligado' | 'parado'): void {
  escolha = nova
  gravar('aba', 'movimento:v1', nova)
  atualizar()
}

let quadros = 0
let tempo = 0
let lentas = 0

/** Só ritmo.ts chama, uma vez por quadro com animação. Duas janelas lentas seguidas ligam o modo leve. */
export function contarQuadro(dtMs: number): void {
  if (leve) return
  quadros++
  tempo += dtMs
  if (tempo < JANELA_MS) return
  lentas = (quadros * 1000) / tempo < MINIMO_DE_QUADROS ? lentas + 1 : 0
  quadros = 0
  tempo = 0
  if (lentas < 2) return
  leve = true
  gravar('aba', 'leve:v1', '1')
  atualizar()
}

/** A animação dormiu: a janela que ficou pela metade não vale. */
export function esquecerQuadros(): void {
  quadros = 0
  tempo = 0
}
