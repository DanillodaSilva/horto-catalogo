import { PETALA } from './desenho'

/** Oito pétalas gigantes que giram e saem. O desenho tem o tamanho da tela: só ela é pintada. */
export function Abertura() {
  return (
    <svg className="roda-abertura" viewBox="-90 -90 180 180" preserveAspectRatio="xMidYMid slice">
      <g>
        {Array.from({ length: 8 }, (_, indice) => (
          <path key={indice} d={PETALA} transform={`rotate(${indice * 45})`} />
        ))}
      </g>
    </svg>
  )
}
