import { memo, type Ref, useId, useState } from 'react'
import { urlFoto } from '../../../api/foto'
import type { ProdutoPublico } from '../../../api/tipos'
import { MIOLO_DA_PETALA, PETALA } from './desenho'

const CONTORNOS = ['roda-botao', 'roda-laranja', 'roda-amarelo', 'roda-preco']

const PRIMEIRAS = 2

/** As oito pétalas com foto. Quem gira é o elemento em volta do desenho, já pintado. */
export const Disco = memo(function Disco({
  ref,
  produtos,
  giro,
}: {
  ref: Ref<HTMLDivElement>
  produtos: readonly ProdutoPublico[]
  giro: number
}) {
  const recorte = useId()
  // A do alto e a vizinha descem antes e aparecem logo; as oito de uma vez atrasariam todas.
  const [prontas, setProntas] = useState(0)
  const maisUma = () => setProntas((antes) => antes + 1)
  return (
    <div
      ref={ref}
      className="roda-disco"
      aria-hidden="true"
      data-giro={giro}
      style={{ transform: `rotate(${giro}deg)` }}
    >
      <svg viewBox="-270 -270 540 540">
        <clipPath id={recorte}>
          <path d={MIOLO_DA_PETALA} />
        </clipPath>
        {produtos.map(({ fotoId }, indice) => (
          <g key={indice} transform={`rotate(${indice * 45})`}>
            <path className={CONTORNOS[indice % 4]} d={PETALA} />
            {fotoId && (indice < PRIMEIRAS || prontas >= PRIMEIRAS) && (
              <image
                href={urlFoto(fotoId, 'pequena')}
                x="-105"
                y="-255"
                width="210"
                height="215"
                preserveAspectRatio="xMidYMid slice"
                clipPath={`url(#${recorte})`}
                onLoad={indice < PRIMEIRAS ? maisUma : undefined}
                onError={indice < PRIMEIRAS ? maisUma : undefined}
              />
            )}
          </g>
        ))}
      </svg>
    </div>
  )
})
