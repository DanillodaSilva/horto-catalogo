import type { CSSProperties } from 'react'

const PETALA = 'M0 0C-10 -8 -9 -24 0 -30C9 -24 10 -8 0 0'
const GIROS = [0, 60, 120, 180, 240, 300]

/** Uma flor de linha. O caule vira a divisória, que é o <i>. */
export function EnfeiteDoRodape() {
  return (
    <>
      <svg viewBox="0 0 120 132">
        <g transform="translate(44 40)">
          {GIROS.map((giro, indice) => (
            <path
              key={giro}
              d={PETALA}
              pathLength={1}
              transform={`rotate(${giro})`}
              style={{ '--atraso': `${indice * 40}ms` } as CSSProperties}
            />
          ))}
          <circle r="3.5" pathLength={1} />
        </g>
        <path
          className="caule"
          d="M44 70C46 92 44 112 62 123C72 130 92 131.25 120 131.25"
          pathLength={1}
        />
        <path className="folhinha" d="M46 96C32 94 25 85 23 75C36 76 44 84 46 96" pathLength={1} />
      </svg>
      <i />
    </>
  )
}
