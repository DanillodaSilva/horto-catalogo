import { useEffect, useRef, useState } from 'react'
import { ErroSemInternet } from '../api/cliente'
import { mensagemDoErro } from '../api/erros'
import { reduzirFoto } from '../api/foto'

const NAO_ENVIADA = 'A foto não foi enviada. Tente de novo.'

export interface EnvioDeFoto {
  tipo: 'foto' | 'logo'
  enviar: (foto: Blob) => Promise<{ id: string }>
  aoMudar: (id: string) => void
  /** Para desligar "Salvar" enquanto a foto sobe. */
  aoOcupar?: (ocupado: boolean) => void
}

/** Reduz, envia e guarda a foto reduzida para tentar de novo sem escolher outra vez. */
export function useEnvioDeFoto({ tipo, enviar, aoMudar, aoOcupar }: EnvioDeFoto) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, setPendente] = useState<Blob | null>(null)
  const [previa, setPrevia] = useState<string | null>(null)
  const montado = useRef(true)

  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
    }
  }, [])
  useEffect(() => () => void (previa && URL.revokeObjectURL(previa)), [previa])

  async function mandar(preparar: () => Promise<Blob>) {
    setEnviando(true)
    setErro(null)
    aoOcupar?.(true)
    let foto: Blob | null = null
    try {
      foto = await preparar()
      if (!montado.current) return
      setPrevia(URL.createObjectURL(foto))
      const { id } = await enviar(foto)
      if (!montado.current) return
      setPendente(null)
      setPrevia(null)
      aoMudar(id)
    } catch (falha) {
      if (!montado.current) return
      setErro(mensagemDoErro(falha, NAO_ENVIADA, NAO_ENVIADA))
      // Só vale repetir a mesma foto se o problema foi a rede.
      const repetir = falha instanceof ErroSemInternet
      setPendente(repetir ? foto : null)
      if (!repetir) setPrevia(null)
    } finally {
      if (montado.current) setEnviando(false)
      aoOcupar?.(false)
    }
  }

  return {
    enviando,
    erro,
    previa,
    escolher: (arquivo: File) => void mandar(() => reduzirFoto(arquivo, tipo)),
    /** Só existe depois de falha de rede. */
    tentarDeNovo: pendente ? () => void mandar(() => Promise.resolve(pendente)) : null,
  }
}
