import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { aplicarTema } from '../tema/tema'
import { MolduraDaLoja } from './comum/MolduraDaLoja'
import { useEstilo } from './comum/useEstilo'
import { ContextoDaLoja, type ValorDaLoja } from './comum/useLoja'
import type { LojaDaPagina } from './filtro'

const NADA = () => undefined
const ACOES_PARADAS = {
  abrirProduto: NADA,
  porNaSacola: NADA,
  porAssinatura: NADA,
  abrirSacola: NADA,
  abrirFavoritas: NADA,
  chuva: NADA,
}

/** Leva para o quadro as folhas de estilo desta página e as que ainda chegarem (letra e estilo). */
function espelharEstilos(quadro: Document) {
  const copias = new Map<Node, Node>()
  function copiar(original: Node) {
    if (!(original instanceof HTMLLinkElement || original instanceof HTMLStyleElement)) return
    if (original instanceof HTMLLinkElement && original.rel !== 'stylesheet') return
    const copia = original.cloneNode(true) as HTMLLinkElement | HTMLStyleElement
    // O quadro não tem endereço próprio: o caminho precisa ser completo.
    if (original instanceof HTMLLinkElement) (copia as HTMLLinkElement).href = original.href
    copias.set(original, copia)
    quadro.head.append(copia)
  }
  document.head.childNodes.forEach(copiar)
  const observador = new MutationObserver((mudancas) => {
    for (const { addedNodes, removedNodes } of mudancas) {
      addedNodes.forEach(copiar)
      removedNodes.forEach((no) => {
        copias.get(no)?.parentNode?.removeChild(copias.get(no) as Node)
        copias.delete(no)
      })
    }
  })
  observador.observe(document.head, { childList: true })
  return () => observador.disconnect()
}

/**
 * A loja de verdade em um quadro do tamanho de um celular ou de um computador, reduzida para
 * caber. Um <iframe> sem endereço: vw, svh e position: fixed valem para ele, e não para o editor.
 */
export function PreviaDaLoja({
  loja,
  largura,
  altura,
}: {
  loja: LojaDaPagina
  largura: 390 | 1280
  altura: number
}) {
  const moldura = useRef<HTMLDivElement>(null)
  const iframe = useRef<HTMLIFrameElement>(null)
  const [quadro, setQuadro] = useState<Document | null>(null)
  const [escala, setEscala] = useState(1)
  const estilo = useEstilo(loja.visual.modelo)

  useLayoutEffect(() => {
    const elemento = moldura.current
    if (!elemento) return
    const medir = () => setEscala(Math.min(1, elemento.clientWidth / largura) || 1)
    medir()
    if (typeof ResizeObserver === 'undefined') return
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [largura])

  useEffect(() => {
    const documento = iframe.current?.contentDocument
    if (!documento) return
    // Sem o doctype, o quadro abriria no modo antigo do navegador.
    documento.open()
    documento.write('<!doctype html><html lang="pt-BR"><head></head><body></body></html>')
    documento.close()
    documento.documentElement.dataset.movimento = 'parado'
    const parar = espelharEstilos(documento)
    setQuadro(documento)
    return parar
  }, [])

  const { cores, letra, cantos } = loja.visual
  useLayoutEffect(() => {
    if (quadro) aplicarTema(quadro.documentElement, { cores, letra, cantos })
  }, [quadro, cores, letra, cantos])

  const valor = useMemo<ValorDaLoja | null>(
    () => estilo && { ...ACOES_PARADAS, loja, estilo, previa: true, publica: null },
    [loja, estilo],
  )
  let conteudo: ReactNode = null
  if (quadro && valor) {
    conteudo = createPortal(
      <div inert>
        <ContextoDaLoja value={valor}>
          <MolduraDaLoja key={loja.visual.modelo} />
        </ContextoDaLoja>
      </div>,
      quadro.body,
    )
  }
  return (
    <div ref={moldura} style={{ height: altura * escala, overflow: 'hidden' }}>
      <iframe
        ref={iframe}
        title="Prévia da loja"
        tabIndex={-1}
        style={{
          width: largura,
          maxWidth: 'none',
          height: altura,
          border: 0,
          transform: `scale(${escala})`,
          transformOrigin: '0 0',
        }}
      />
      {conteudo}
    </div>
  )
}
