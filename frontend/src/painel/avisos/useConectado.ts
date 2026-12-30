import { useSyncExternalStore } from 'react'

function acompanhar(aoMudar: () => void) {
  window.addEventListener('online', aoMudar)
  window.addEventListener('offline', aoMudar)
  return () => {
    window.removeEventListener('online', aoMudar)
    window.removeEventListener('offline', aoMudar)
  }
}

export function useConectado() {
  return useSyncExternalStore(acompanhar, () => navigator.onLine)
}
