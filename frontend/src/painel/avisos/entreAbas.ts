const NOME = 'avisos-do-painel'
/** Tempo para o recado chegar às outras abas antes de soltar a vez. */
const RECADO_MS = 300

export type Meio = 'som' | 'sistema'
interface Recado {
  meio: Meio
  ate: number
}

/**
 * Com o painel em duas abas, cada pedido toca e notifica uma vez só. Não há aba principal: avisa a
 * primeira que descobrir o pedido e conseguir avisar. A que está com o som bloqueado não segura
 * a vez. Sem suporte do navegador, as duas avisam.
 */
export function criarEntreAbas() {
  let canal: BroadcastChannel | null = null
  let ligada = false
  const feitoAte: Record<Meio, number> = { som: 0, sistema: 0 }
  const anotar = ({ meio, ate }: Recado) => {
    feitoAte[meio] = Math.max(feitoAte[meio], ate)
  }

  /** Conta às outras que este meio já cumpriu o aviso até o pedido `ate`. */
  function jaFoi(meio: Meio, ate: number) {
    anotar({ meio, ate })
    canal?.postMessage({ meio, ate } satisfies Recado)
  }

  return {
    ligar: () => {
      ligada = true
      if (typeof BroadcastChannel !== 'undefined') {
        canal = new BroadcastChannel(NOME)
        canal.onmessage = ({ data }: MessageEvent<Recado>) => anotar(data)
      }
      return () => {
        ligada = false
        canal?.close()
        canal = null
      }
    },
    jaFoi,
    /** `fazer` devolve se conseguiu. Se não, outra aba ainda pode. */
    umaSo: async (meio: Meio, ate: number, fazer: () => boolean | Promise<boolean>) => {
      const tentar = async () => {
        if (!ligada || feitoAte[meio] >= ate || !(await fazer())) return false
        jaFoi(meio, ate)
        return true
      }
      if (!canal || !navigator.locks) return void (await tentar())
      await navigator.locks.request(`${NOME}:${meio}`, async () => {
        if (await tentar()) await new Promise((pronto) => setTimeout(pronto, RECADO_MS))
      })
    },
  }
}
