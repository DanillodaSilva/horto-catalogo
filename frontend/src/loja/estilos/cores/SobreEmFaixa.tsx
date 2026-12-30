import { FotoDaLoja } from '../../comum/FotoDaLoja'
import { useLoja } from '../../comum/useLoja'

/** O "Sobre" deste estilo é uma foto só, de ponta a ponta. A capa entra aqui: o início usa produto. */
export function SobreEmFaixa({ titulo }: { titulo: string }) {
  const { loja } = useLoja()
  const { sobre, capaId } = loja.visual
  if (!sobre) return null
  const foto = capaId ?? loja.produtos.filter(({ fotoId }) => fotoId)[1]?.fotoId ?? null
  return (
    <section id="sobre" className="sobre-em-faixa">
      <div className="sobre-em-faixa-foto">
        <FotoDaLoja id={foto} sizes="100vw" tamanhoDaFlor={160} />
      </div>
      <div className="sobre-em-faixa-texto">
        <h2>{titulo}</h2>
        <p className="com-linhas">{sobre}</p>
      </div>
    </section>
  )
}
