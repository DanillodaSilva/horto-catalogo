import { useContext } from 'react'
import { apagar, gravar, ler } from '../comum/armazenamento'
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

const REDUZIDO = '(prefers-reduced-motion: reduce)'
let leve = ler('aba', 'leve:v1') === '1' || aparelhoFraco()
let botao = ler('aba', 'movimento:v1') === 'parado'

function calcular(): Movimento {
  return botao || combina(REDUZIDO) ? 'parado' : leve ? 'leve' : 'cheio'
}

const movimento = criarDeposito<Movimento>(calcular())

function atualizar() {
  const novo = calcular()
  if (novo === movimento.agora()) return
  movimento.trocar(novo)
  // O que já corria não pode terminar sozinho depois de a pessoa pedir para parar.
  if (novo === 'parado') document.getAnimations?.().forEach((animacao) => animacao.cancel())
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

/** O botão do rodapé. Quem já pede menos movimento no aparelho não precisa dele. */
export function aparelhoPedeCalma() {
  return combina(REDUZIDO)
}

export function pararAnimacoes(parar: boolean): void {
  botao = parar
  if (parar) gravar('aba', 'movimento:v1', 'parado')
  else apagar('aba', 'movimento:v1')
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
