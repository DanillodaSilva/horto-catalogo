import { useState } from 'react'
import { ErroApi } from '../api/cliente'
import { mensagemDoErro } from '../api/erros'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { Confirmacao } from '../componentes/Confirmacao'

/** Acima do botão de salvar. No conflito de versão, oferece os dados novos. */
export function FalhaAoSalvar({
  falha,
  mudou,
  atualizar,
}: {
  falha: unknown
  mudou: boolean
  /** Busca de novo e troca os campos. */
  atualizar?: () => Promise<void>
}) {
  const [perguntando, setPerguntando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  if (!falha) return null

  const conflito = falha instanceof ErroApi && falha.codigo === 'VERSAO_DESATUALIZADA'
  if (!conflito || !atualizar) return <Aviso tom="erro">{mensagemDoErro(falha)}</Aviso>

  async function buscarNovos() {
    setOcupado(true)
    setErro(null)
    try {
      await atualizar?.()
      setPerguntando(false)
    } catch (motivo) {
      setErro(mensagemDoErro(motivo, 'Não deu para carregar. Tente de novo.'))
      setPerguntando(true)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Aviso tom="atencao">
      Os dados mudaram. Atualize a página.
      <Botao
        variante="contorno"
        ocupado={ocupado}
        textoOcupado="Atualizando"
        onClick={() => (mudou ? setPerguntando(true) : void buscarNovos())}
      >
        Atualizar
      </Botao>
      <Confirmacao
        aberta={perguntando}
        titulo="Atualizar a página?"
        texto="O que você escreveu aqui será trocado pelos dados novos."
        acao="Atualizar"
        textoOcupado="Atualizando"
        ocupado={ocupado}
        erro={erro}
        aoConfirmar={() => void buscarNovos()}
        aoVoltar={() => {
          setPerguntando(false)
          setErro(null)
        }}
      />
    </Aviso>
  )
}
