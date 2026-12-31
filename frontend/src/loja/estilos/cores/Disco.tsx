import { useEffect, useRef } from 'react'
import type { ProdutoPublico } from '../../../api/tipos'
import { formatarPreco } from '../../../util/preco'
import { BotaoDaLoja } from '../../comum/Botao'
import { FotoDaLoja } from '../../comum/FotoDaLoja'
import { LARGURA_NO_DISCO } from '../../comum/primeiraFoto'
import { useLoja } from '../../comum/useLoja'
import { useMovimento } from '../../vivo/modoLeve'
import { registrar } from '../../vivo/ritmo'
import { FotoQueTroca } from '../petala/FotoQueTroca'

const VOLTA_MS = 60_000
const CIRCULO_QUE_GIRA = [
  { clipPath: 'circle(0% at 50% 50%)', transform: 'rotate(-40deg) scale(1.3)' },
  { clipPath: 'circle(50% at 50% 50%)', transform: 'none' },
]

/** Traços em volta da foto, uma volta por minuto, só enquanto estão à vista. */
function Anel() {
  const anel = useRef<HTMLSpanElement>(null)
  const cheio = useMovimento() === 'cheio'
  useEffect(() => {
    const elemento = anel.current
    const janela = elemento?.ownerDocument.defaultView
    if (!elemento || !janela?.IntersectionObserver || !cheio) return
    let aVista = false
    let angulo = 0
    const { acordar, parar } = registrar((dtMs) => {
      angulo = (angulo + (dtMs * 360) / VOLTA_MS) % 360
      elemento.style.transform = `rotate(${angulo}deg)`
      return aVista
    })
    const observador = new janela.IntersectionObserver(([entrada]) => {
      aVista = entrada?.isIntersecting ?? false
      elemento.style.willChange = aVista ? 'transform' : ''
      if (aVista) acordar()
    })
    observador.observe(elemento)
    return () => {
      parar()
      observador.disconnect()
      elemento.style.willChange = ''
    }
  }, [cheio])
  return <span ref={anel} className="disco-anel" aria-hidden="true" />
}

/** A foto redonda e a pílula do produto. Sem produto, a capa da loja. */
export function Disco({ produto }: { produto: ProdutoPublico | undefined }) {
  const { loja, abrirProduto } = useLoja()
  return (
    <div className="disco">
      <Anel />
      <div className="disco-foto" data-capa="">
        {produto ? (
          <FotoQueTroca
            produto={produto}
            sizes={LARGURA_NO_DISCO}
            prioridade
            entrada={CIRCULO_QUE_GIRA}
            duracaoMs={900}
          />
        ) : (
          <FotoDaLoja id={loja.visual.capaId} sizes={LARGURA_NO_DISCO} prioridade tamanhoDaFlor={160} />
        )}
      </div>
      {produto && (
        <div className="disco-produto">
          <p aria-live="polite">
            <strong data-longo={[...produto.nome].length > 30 || undefined}>{produto.nome}</strong>
            {formatarPreco(produto.precoCentavos)}
          </p>
          <BotaoDaLoja onClick={() => abrirProduto(produto.id)}>Eu quero</BotaoDaLoja>
        </div>
      )}
    </div>
  )
}
