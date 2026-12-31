import type { MouseEvent } from 'react'
import { classes, estiloDoBotao } from './estilos'

/** Primeiro foco da página. Só aparece com o teclado. A tela precisa de <main id="conteudo">. */
export function PularParaConteudo() {
  // Sem mudar o endereço: "#conteudo" abriria a pergunta de sair sem salvar.
  function pular(evento: MouseEvent) {
    evento.preventDefault()
    const conteudo = document.getElementById('conteudo')
    if (!conteudo) return
    conteudo.tabIndex = -1
    conteudo.focus()
  }
  return (
    <a
      href="#conteudo"
      onClick={pular}
      className={classes(estiloDoBotao(), 'fixed top-2 left-2 z-20 not-focus:-translate-y-[200%]')}
    >
      Pular para o conteúdo
    </a>
  )
}
