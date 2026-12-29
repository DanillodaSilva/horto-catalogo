import { useSyncExternalStore } from 'react'
import { Aviso } from './Aviso'

function acompanhar(aoMudar: () => void) {
  window.addEventListener('online', aoMudar)
  window.addEventListener('offline', aoMudar)
  return () => {
    window.removeEventListener('online', aoMudar)
    window.removeEventListener('offline', aoMudar)
  }
}

/** Logo abaixo do topo. Some sozinho quando a conexão volta. */
export function SemInternet({ children }: { children: string }) {
  const conectado = useSyncExternalStore(acompanhar, () => navigator.onLine)
  return conectado ? null : (
    <div className="px-margem pt-3">
      <Aviso tom="erro">{children}</Aviso>
    </div>
  )
}
