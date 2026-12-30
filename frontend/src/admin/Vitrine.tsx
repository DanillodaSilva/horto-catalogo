import { type CSSProperties, type ReactNode, useEffect, useState } from 'react'
import { urlFoto } from '../api/foto'
import type { Modelo, Visual } from '../api/tipos'
import { estiloDoTema } from '../componentes/estiloDoTema'
import { classes } from '../componentes/estilos'
import { carregarLetra } from '../tema/letras'

type VisualDaVitrine = Pick<Visual, 'modelo' | 'cores' | 'letra' | 'cantos' | 'frase' | 'capaId'>

const volta = (quantas: number) => Array.from({ length: quantas }, (_, indice) => (360 / quantas) * indice)

/** Flor desenhada, para a loja que ainda não tem foto de capa. */
function Flor({
  cores: [fora, dentro, miolo],
  petalas = 9,
  estilo,
}: {
  cores: readonly [fora: string, dentro: string, miolo: string]
  petalas?: number
  estilo?: CSSProperties
}) {
  return (
    <svg viewBox="-50 -50 100 100" className="v-flor" style={estilo}>
      {volta(petalas).map((giro) => (
        <ellipse key={giro} cy="-28" rx="13" ry="21" fill={fora} transform={`rotate(${giro})`} />
      ))}
      {volta(petalas).map((giro) => (
        <ellipse
          key={giro}
          cy="-17"
          rx="8.5"
          ry="15"
          fill={dentro}
          transform={`rotate(${giro + 180 / petalas})`}
        />
      ))}
      <circle r="9" fill={miolo} />
    </svg>
  )
}

const PESSEGO = ['#e98f7c', '#f7c3ad', '#7a2b3a'] as const
const GIRASSOL = ['#f2a900', '#ffd447', '#4a2a08'] as const
const LARANJA = ['#ef7f45', '#f8b27e', '#8a3b14'] as const
const BRANCA = ['#d9d3c4', '#f7f2e4', '#d6ff5a'] as const

function Folha({ lado }: { lado: 'esquerda' | 'direita' }) {
  return (
    <svg viewBox="0 0 60 120" className={`v-folha v-${lado}`} preserveAspectRatio="none">
      <path d="M0 0C10 30 16 70 0 120z" fill="#1f6a45" />
      {[0, 1, 2, 3, 4, 5, 6].map((linha) => (
        <path
          key={linha}
          d={`M0 ${linha * 18 - 8}C22 ${linha * 17 - 12} 44 ${linha * 16} ${58 - linha * 4} ${linha * 17 + 14}C36 ${linha * 17 + 12} 14 ${linha * 17 + 8} 0 ${linha * 18 + 6}z`}
          fill={linha % 2 ? '#2f8a5a' : '#3fa56d'}
        />
      ))}
    </svg>
  )
}

const HASTES = [
  { x: 16, y: 62, cores: LARANJA },
  { x: 38, y: 50, cores: PESSEGO },
  { x: 62, y: 58, cores: LARANJA },
  { x: 84, y: 48, cores: PESSEGO },
] as const

const PETALA = 'M0 0C-30-26-25-72 0-96C25-72 30-26 0 0z'
const CORES_DA_RODA = ['#d3165f', '#ff5a1f', '#ffd400', '#00563c'] as const

/** O desenho de cada estilo, com a capa no lugar que ela ocupa naquela loja. */
const CENAS: Record<Modelo, (capa: ReactNode) => ReactNode> = {
  PETALA: (capa) => (
    <div className="v-lado">
      {capa ?? (
        <>
          <Flor cores={PESSEGO} estilo={{ width: '62%', left: '34%', top: '34%' }} />
          <Flor cores={['#c96a78', '#eda79f', '#5c1c2c']} estilo={{ width: '44%', left: '12%', top: '10%' }} />
          <Flor cores={['#efe1d6', '#fffaf3', '#e9b45c']} petalas={7} estilo={{ width: '32%', left: '64%', top: '2%' }} />
        </>
      )}
    </div>
  ),
  MATA: (capa) => (
    <>
      <div className="v-tudo v-escura">{capa}</div>
      <Folha lado="esquerda" />
      <Folha lado="direita" />
    </>
  ),
  CORES: (capa) => (
    <div className="v-disco">
      <svg viewBox="-50 -50 100 100" className="v-anel">
        <circle r="46" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray="5 9.45" />
      </svg>
      <div>{capa ?? <Flor cores={GIRASSOL} petalas={13} estilo={{ inset: '-4%', width: '108%' }} />}</div>
    </div>
  ),
  TRACO: (capa) => (
    <div className="v-tudo">
      {capa ?? (
        <svg viewBox="0 0 100 100" className="v-hastes" preserveAspectRatio="xMidYMax meet">
          {HASTES.map(({ x, y }) => (
            <path
              key={x}
              d={`M${x} ${y}C${x + 4} ${y + 18} ${x - 4} ${y + 30} ${x} 104`}
              fill="none"
              stroke="#5f8f3c"
              strokeWidth="1.6"
            />
          ))}
          {HASTES.map(({ x, y, cores: [fora, dentro] }) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              <ellipse rx="10" ry="8" fill={fora} />
              <ellipse rx="7" ry="5.4" cy="-1.4" fill={dentro} />
              <ellipse rx="3" ry="2.2" cy="-2.4" fill={fora} />
            </g>
          ))}
        </svg>
      )}
    </div>
  ),
  NOITE: (capa) => (
    <div className="v-mural">
      <div>{capa ?? <Flor cores={LARANJA} petalas={6} />}</div>
      <div>
        <Flor cores={BRANCA} petalas={6} />
      </div>
      <div>
        <Flor cores={['#e5488c', '#ffa7cc', '#5b0f33']} petalas={11} />
      </div>
      <div className="v-apagada">
        <Flor cores={GIRASSOL} petalas={8} />
      </div>
      <div>{capa ?? <Flor cores={['#c98a1b', '#e9c04a', '#5b3208']} petalas={10} />}</div>
    </div>
  ),
  RODA: (capa) => (
    <div className="v-giro">
      <svg viewBox="-100 -100 200 200">
        {volta(8).map((giro, indice) => (
          <g key={giro} transform={`rotate(${giro})`}>
            <path d={PETALA} fill={CORES_DA_RODA[indice % 4]} />
            <path
              d={PETALA}
              transform="translate(0 -9) scale(.8)"
              fill={['#ffd1e2', '#ffd9b8', '#fff3a6', '#a9dcb4'][indice % 4]}
            />
          </g>
        ))}
      </svg>
      {capa && <div>{capa}</div>}
      <b />
    </div>
  ),
}

/**
 * A primeira tela da loja em miniatura, com as cores, a letra, a frase e a capa dela. É desenho, e
 * não captura: acompanha o cadastro. Decorativa: o nome da loja ou do estilo fica escrito ao lado.
 */
export function Vitrine({
  nome,
  visual,
  className,
}: {
  nome: string
  visual: VisualDaVitrine
  /** Proporção e cantos. */
  className?: string
}) {
  const { modelo, letra, frase, capaId } = visual
  const [quebrada, setQuebrada] = useState<string | null>(null)
  useEffect(() => void carregarLetra(letra), [letra])

  const capa = capaId && capaId !== quebrada && (
    <img
      src={urlFoto(capaId, 'media')}
      alt=""
      width={800}
      height={800}
      loading="lazy"
      decoding="async"
      className="v-capa"
      onError={() => setQuebrada(capaId)}
    />
  )
  const titulo = modelo === 'NOITE' ? nome : frase
  return (
    <div
      aria-hidden="true"
      className={classes('tema v-vitrine', `v-${modelo.toLowerCase()}`, className)}
      style={estiloDoTema(visual)}
    >
      {CENAS[modelo](capa || null)}
      <span className="v-marca">{nome}</span>
      <div className="v-texto">
        <p className={classes('v-frase', titulo.length > 32 && 'v-longa')}>{titulo}</p>
        {modelo === 'NOITE' && <p className="v-apoio">{frase}</p>}
        {modelo === 'CORES' && (
          <span className="v-pontos">
            <i />
            <i />
            <i />
            <i />
          </span>
        )}
        <span className="v-botao">Ver flores</span>
      </div>
    </div>
  )
}
