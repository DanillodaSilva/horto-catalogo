import { useEffect, useRef, useState } from 'react'

const DURACAO_MS = 800

/** O número que vai na tela enquanto conta até `valor`. Sem movimento, vai direto. */
export function useContagem(valor: number) {
  const [visto, setVisto] = useState(valor)
  const atual = useRef(valor)

  useEffect(() => {
    const inicio = atual.current
    if (inicio === valor) return
    const mostrar = (numero: number) => {
      atual.current = numero
      setVisto(numero)
    }
    const direto =
      document.hidden || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches !== false
    let quadro = 0
    let comeco = 0
    const passo = (agora: number) => {
      comeco ||= agora
      const parte = direto ? 1 : Math.min(1, (agora - comeco) / DURACAO_MS)
      mostrar(Math.round(inicio + (valor - inicio) * (1 - (1 - parte) ** 3)))
      if (parte < 1) quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
  }, [valor])

  return visto
}
