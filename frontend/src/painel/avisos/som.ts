import { somDoAviso } from './preferencias'

/** `espera`: o navegador só deixa tocar depois de um clique na página. */
export type EstadoDoSom = 'espera' | 'pronto' | 'sem-suporte'

const DESTRAVA = ['click', 'keydown'] as const

/** Dois toques suaves, 0,9 s ao todo, feitos na hora: não há arquivo de som. */
function doisToques(audio: AudioContext) {
  for (const [frequencia, atraso] of [
    [659.25, 0],
    [880, 0.2],
  ] as const) {
    const inicio = audio.currentTime + 0.02 + atraso
    const fim = inicio + 0.65
    const nota = audio.createOscillator()
    const volume = audio.createGain()
    nota.type = 'sine'
    nota.frequency.value = frequencia
    volume.gain.setValueAtTime(0.0001, inicio)
    volume.gain.exponentialRampToValueAtTime(0.25, inicio + 0.03)
    volume.gain.exponentialRampToValueAtTime(0.0001, fim)
    nota.connect(volume).connect(audio.destination)
    nota.start(inicio)
    nota.stop(fim)
  }
}

/** O AudioContext nasce no primeiro clique: antes disso o navegador o deixaria parado. */
export function criarSom() {
  let audio: AudioContext | null = null
  const ouvintes = new Set<() => void>()
  const contar = () => ouvintes.forEach((ouvinte) => ouvinte())

  const estado = (): EstadoDoSom => {
    if (typeof AudioContext === 'undefined') return 'sem-suporte'
    return audio?.state === 'running' ? 'pronto' : 'espera'
  }

  /** Só tem efeito dentro de um clique, ou depois que a página já recebeu um. */
  async function liberar() {
    if (estado() !== 'espera') return estado() === 'pronto'
    try {
      if (!audio) {
        audio = new AudioContext()
        audio.addEventListener('statechange', contar)
      }
      const deste = audio
      // Sem permissão, resume() pode nunca responder.
      await Promise.race([deste.resume(), new Promise((pronto) => setTimeout(pronto, 500))])
    } catch {
      // Sem placa de som ou bloqueado: continua em espera.
    }
    contar()
    return estado() === 'pronto'
  }
  const aoTocarNaPagina = () => {
    if (somDoAviso.ligada()) void liberar()
  }
  const jaClicou = () => navigator.userActivation?.hasBeenActive === true

  return {
    estado,
    acompanhar: (ouvinte: () => void) => {
      ouvintes.add(ouvinte)
      return () => void ouvintes.delete(ouvinte)
    },
    ligar: () => {
      for (const tipo of DESTRAVA) window.addEventListener(tipo, aoTocarNaPagina, true)
      // Quem acabou de entrar já clicou nesta página.
      if (jaClicou()) aoTocarNaPagina()
      return () => {
        for (const tipo of DESTRAVA) window.removeEventListener(tipo, aoTocarNaPagina, true)
        audio?.removeEventListener('statechange', contar)
        void audio?.close().catch(() => undefined)
        audio = null
      }
    },
    /** Devolve se tocou mesmo. */
    tocar: async () => {
      // O aparelho pode ter dormido e parado o som: tenta de novo antes de desistir.
      if (!audio && !jaClicou()) return false
      if (!(await liberar()) || !audio) return false
      doisToques(audio)
      return true
    },
    /** Dentro do clique: ativa e toca uma vez, como prova. */
    provar: async () => {
      if ((await liberar()) && audio) doisToques(audio)
    },
  }
}
export type Som = ReturnType<typeof criarSom>
