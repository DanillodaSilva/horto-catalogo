import { useLayoutEffect, useRef } from 'react'

/** A frase grande da primeira tela. Cada linha sobe por trás de uma borda, uma depois da outra. */
export function Frase({ texto }: { texto: string }) {
  const titulo = useRef<HTMLHeadingElement>(null)
  // Onde a linha quebra depende da letra e da tela: só se sabe depois de desenhar.
  useLayoutEffect(() => {
    let linha = -1
    let alto = -1
    const palavras = [...(titulo.current?.children ?? [])] as HTMLElement[]
    const altos = palavras.map((palavra) => palavra.offsetTop)
    palavras.forEach((palavra, indice) => {
      if (altos[indice] !== alto) linha++
      alto = altos[indice] ?? alto
      palavra.style.setProperty('--linha-da-frase', String(linha))
    })
  }, [texto])
  const letras = [...texto].length
  return (
    <h1 ref={titulo} data-letras={letras > 46 ? 'muitas' : letras > 32 ? 'medias' : undefined}>
      {texto
        .trim()
        .split(/\s+/)
        .flatMap((palavra, indice) => [
          indice > 0 && ' ',
          <span key={indice} className="palavra">
            <span>{palavra}</span>
          </span>,
        ])}
    </h1>
  )
}
