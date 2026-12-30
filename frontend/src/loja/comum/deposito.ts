import { useSyncExternalStore } from 'react'

/** Estado pequeno fora do React, para ação de toque não redesenhar a página inteira. */
export function criarDeposito<T>(inicial: T) {
  let valor = inicial
  const ouvintes = new Set<() => void>()
  const acompanhar = (ouvinte: () => void) => {
    ouvintes.add(ouvinte)
    return () => void ouvintes.delete(ouvinte)
  }
  const agora = () => valor
  return {
    agora,
    trocar(novo: T) {
      if (Object.is(novo, valor)) return
      valor = novo
      ouvintes.forEach((avisar) => avisar())
    },
    acompanhar,
    useValor: () => useSyncExternalStore(acompanhar, agora),
  }
}

/** Outra aba da mesma loja mexeu nesta chave. */
export function aoMudarEmOutraAba(chave: string, reler: () => void) {
  window.addEventListener('storage', ({ key }) => {
    if (key === chave || key === null) reler()
  })
}
