const PETALA = 'M0 0C-34 -26 -30 -84 0 -104C30 -84 34 -26 0 0'

/** Uma flor desenhada a traço. Depois dela, a capa floresce no mesmo ponto (traco.css). */
export function Abertura() {
  return (
    <div className="traco-abertura">
      <svg viewBox="-150 -160 300 620">
        <path pathLength={1} d="M0 0C14 130 -24 250 6 460" />
        <path pathLength={1} d="M-4 250C-70 240 -96 190 -104 150C-50 150 -16 196 -4 250" />
        <g>
          {Array.from({ length: 8 }, (_, indice) => (
            <path key={indice} pathLength={1} d={PETALA} transform={`rotate(${indice * 45})`} />
          ))}
        </g>
      </svg>
    </div>
  )
}
