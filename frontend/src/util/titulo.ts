import { useEffect } from 'react'

/** Título da aba. Partes vazias saem: useTitulo('Pedidos', 'Painel do horto'). */
export function useTitulo(...partes: (string | undefined)[]) {
  const titulo = partes.filter(Boolean).join(' | ')
  useEffect(() => {
    if (titulo) document.title = titulo
  }, [titulo])
}
