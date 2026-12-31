import { type CSSProperties, useId, useLayoutEffect, useRef } from 'react'
import { urlFoto } from '../../api/foto'
import { marcarFechamento } from '../comum/toqueDuplo'
import { useLoja } from '../comum/useLoja'
import { parDeCores } from './cor'
import { useMovimento } from './modoLeve'
import { usePetalas } from './usePetalas'

/** Centro, tamanho e cor de cada flor, em uma área de 300 × 380. */
const FLORES = [
  [150, 78, 34, 0],
  [88, 112, 28, 1],
  [212, 110, 28, 2],
  [118, 150, 25, 3],
  [184, 152, 25, 1],
] as const

function atraso(ms: number) {
  return { animationDelay: `${ms}ms` } satisfies CSSProperties
}

/** O miolo de cada flor é a foto de um produto pedido; sem foto, amarelo. */
function Buque({ cores, fotos }: { cores: readonly string[]; fotos: readonly (string | null)[] }) {
  const id = useId()
  const comFoto = fotos.filter((foto) => foto !== null)
  return (
    <svg className="buque" viewBox="0 0 300 380" aria-hidden="true">
      {FLORES.map(([x, y], indice) => (
        <path
          key={indice}
          className="haste"
          style={atraso(indice * 90)}
          d={`M150 330Q${(150 + x) / 2} 240 ${x} ${y}`}
        />
      ))}
      <path className="dobra esquerda" style={atraso(1150)} d="M150 345L52 176Q100 214 168 226Z" />
      {FLORES.map(([x, y, raio, cor], indice) => {
        const par = parDeCores(cores[cor % cores.length] ?? '#ffffff')
        const foto = comFoto[indice]
        const miolo = raio * (foto ? 0.52 : 0.3)
        return (
          <g key={indice} className="flor" style={atraso(450 + indice * 120)}>
            {Array.from({ length: 8 }, (_, petala) => (
              <ellipse
                key={petala}
                cx={x}
                cy={y - raio * 0.62}
                rx={raio * 0.36}
                ry={raio * 0.62}
                fill={par[petala % 2]}
                transform={`rotate(${petala * 45} ${x} ${y})`}
              />
            ))}
            {foto ? (
              <>
                <clipPath id={`${id}-${indice}`}>
                  <circle cx={x} cy={y} r={miolo} />
                </clipPath>
                <image
                  href={urlFoto(foto, 'pequena')}
                  x={x - miolo}
                  y={y - miolo}
                  width={miolo * 2}
                  height={miolo * 2}
                  preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#${id}-${indice})`}
                />
              </>
            ) : (
              <circle className="miolo" cx={x} cy={y} r={miolo} />
            )}
          </g>
        )
      })}
      <path className="dobra direita" style={atraso(1350)} d="M150 345L250 178Q196 236 104 252Z" />
      <path className="dobra esquerda" style={atraso(1500)} d="M150 345L84 232Q140 262 190 278Z" />
      <g className="laco" style={atraso(1750)}>
        <path d="M150 300C120 268 92 284 104 302S140 312 150 300C180 268 208 284 196 302S160 312 150 300Z" />
        <path d="M146 302L126 348L142 340L150 304L160 340L176 348L154 302Z" />
        <circle cx="150" cy="300" r="8" />
      </g>
    </svg>
  )
}

/**
 * Depois de o servidor gravar o pedido. Os dois botões estão no lugar desde o primeiro quadro;
 * o buquê se monta em cima deles, só como enfeite.
 */
export function CenaDeCompra({
  titulo,
  apoio,
  linkDoWhatsapp,
  fotos,
  aoVoltar,
}: {
  titulo: string
  apoio: string
  linkDoWhatsapp: string
  fotos: readonly (string | null)[]
  aoVoltar(): void
}) {
  const { estilo } = useLoja()
  const movimento = useMovimento()
  const dialogo = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const zap = useRef<HTMLAnchorElement>(null)
  const { cores, forma } = estilo.petalas
  usePetalas(canvas, { cores, forma, fundo: false, cena: true })

  useLayoutEffect(() => {
    const janela = dialogo.current
    if (!janela) return
    if (!janela.open) janela.showModal()
    zap.current?.focus({ preventScroll: true })
    return () => janela.close()
  }, [])

  return (
    <dialog
      ref={dialogo}
      className="cena"
      aria-labelledby="cena-titulo"
      data-movimento-da-cena={movimento}
      onClose={() => {
        if (!dialogo.current?.open) aoVoltar()
      }}
    >
      {movimento === 'cheio' && <canvas ref={canvas} className="petalas" aria-hidden="true" />}
      <div className="cena-miolo">
        <div className="balanco">
          <Buque cores={cores} fotos={fotos} />
        </div>
        <h2 id="cena-titulo" className="cena-texto">
          {titulo}
        </h2>
        <p className="cena-texto">{apoio}</p>
        <div className="cena-botoes">
          <a
            ref={zap}
            href={linkDoWhatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="botao"
          >
            Abrir o WhatsApp
          </a>
          <button
            type="button"
            className="botao contorno"
            onClick={() => {
              marcarFechamento()
              aoVoltar()
            }}
          >
            Voltar à loja
          </button>
        </div>
        <p className="nota">Se fechar ou recarregar esta página, a mensagem se perde.</p>
      </div>
    </dialog>
  )
}
