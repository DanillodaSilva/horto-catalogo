import { PETALA } from './desenho'

const CORES = ['--botao', '--roda-laranja', '--roda-amarelo', '--abertura']

/** A flor da roda, com metade para fora da borda. */
export function EnfeiteDoRodape() {
  return (
    <div>
      <svg viewBox="-270 -270 540 540">
        {[...CORES, ...CORES].map((cor, indice) => (
          <path
            key={indice}
            d={PETALA}
            transform={`rotate(${indice * 45})`}
            style={{ fill: `var(${cor})` }}
          />
        ))}
        <circle r="62" style={{ fill: 'var(--roda-sombra)' }} />
        <circle r="54" style={{ fill: 'var(--roda-amarelo)' }} />
      </svg>
    </div>
  )
}
