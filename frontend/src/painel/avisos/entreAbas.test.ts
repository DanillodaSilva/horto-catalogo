import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { criarEntreAbas } from './entreAbas'

/** Um canal na mesma página: entrega às outras pontas depois de um instante. */
class CanalFalso {
  static abertos = new Set<CanalFalso>()
  onmessage: ((evento: { data: unknown }) => void) | null = null
  constructor() {
    CanalFalso.abertos.add(this)
  }
  postMessage(data: unknown) {
    for (const outro of CanalFalso.abertos) if (outro !== this) setTimeout(() => outro.onmessage?.({ data }), 5)
  }
  close() {
    CanalFalso.abertos.delete(this)
  }
}

let fila: Promise<unknown>
let desligar: (() => void)[]
const aba = () => {
  const abas = criarEntreAbas()
  desligar.push(abas.ligar())
  return abas
}

beforeEach(() => {
  fila = Promise.resolve()
  desligar = []
  vi.stubGlobal('BroadcastChannel', CanalFalso)
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: { request: (_: string, fazer: () => Promise<unknown>) => (fila = fila.then(fazer)) },
  })
})
afterEach(() => {
  desligar.forEach((um) => um())
  Reflect.deleteProperty(navigator, 'locks')
  vi.unstubAllGlobals()
})

it('duas abas que descobrem juntas: só uma avisa', async () => {
  const [a, b] = [aba(), aba()]
  const tocar = vi.fn(() => true)
  await Promise.all([a.umaSo('som', 11, tocar), b.umaSo('som', 11, tocar)])
  expect(tocar).toHaveBeenCalledTimes(1)
  await b.umaSo('som', 12, tocar)
  expect(tocar).toHaveBeenCalledTimes(2)
})

it('a que não consegue tocar deixa para a outra', async () => {
  const [bloqueada, boa] = [aba(), aba()]
  const tocar = vi.fn(() => true)
  await Promise.all([bloqueada.umaSo('som', 11, () => false), boa.umaSo('som', 11, tocar)])
  expect(tocar).toHaveBeenCalledTimes(1)
})

it('aba à frente dispensa a notificação das outras, mas não o som', async () => {
  const [frente, atras] = [aba(), aba()]
  frente.jaFoi('sistema', 11)
  await new Promise((pronto) => setTimeout(pronto, 20))
  const fazer = vi.fn(() => true)
  await atras.umaSo('sistema', 11, fazer)
  expect(fazer).not.toHaveBeenCalled()
  await atras.umaSo('som', 11, fazer)
  expect(fazer).toHaveBeenCalledTimes(1)
})

it('sem suporte, cada aba avisa; desligada, nenhuma', async () => {
  Reflect.deleteProperty(navigator, 'locks')
  vi.stubGlobal('BroadcastChannel', undefined)
  const [a, b] = [aba(), aba()]
  const tocar = vi.fn(() => true)
  await a.umaSo('som', 11, tocar)
  await b.umaSo('som', 11, tocar)
  expect(tocar).toHaveBeenCalledTimes(2)
  desligar.forEach((um) => um())
  await a.umaSo('som', 12, tocar)
  expect(tocar).toHaveBeenCalledTimes(2)
})
