import type { ReactNode } from 'react'
import { FotoDaLoja } from './FotoDaLoja'
import { useLoja } from './useLoja'

/** Seção de id "sobre". Sem texto no cadastro, não existe. O título é do estilo; `children`, o botão. */
export function Sobre({ titulo, children }: { titulo: string; children?: ReactNode }) {
  const { loja } = useLoja()
  const { sobre, capaId } = loja.visual
  if (!sobre) return null
  // Primeiro o segundo produto mais novo com foto; sem ele, a capa.
  const foto = loja.produtos.filter(({ fotoId }) => fotoId)[1]?.fotoId ?? capaId
  return (
    <section id="sobre" className="sobre">
      <div className="sobre-foto">
        <FotoDaLoja id={foto} sizes="(max-width: 860px) 100vw, 50vw" />
      </div>
      <div className="sobre-texto">
        <h2>{titulo}</h2>
        <p className="com-linhas">{sobre}</p>
        {children}
      </div>
    </section>
  )
}
