import { useSyncExternalStore } from 'react'

function acompanhar(aoMudar: () => void) {
  window.addEventListener('online', aoMudar)
  window.addEventListener('offline', aoMudar)
  return () => {
    window.removeEventListener('online', aoMudar)
    window.removeEventListener('offline', aoMudar)
  }
}

/** Faixa abaixo do topo. Some sozinha. `falhou`: a última busca não chegou ao servidor. */
export function SemInternet({ falhou }: { falhou: boolean }) {
  const conectado = useSyncExternalStore(acompanhar, () => navigator.onLine)
  return conectado && !falhou ? null : (
    <p className="sem-internet" role="status">
      Sem internet. Sua sacola está guardada.
    </p>
  )
}
