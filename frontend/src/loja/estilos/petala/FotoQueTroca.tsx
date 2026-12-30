import { useEffect, useRef, useState } from 'react'
import type { ProdutoPublico } from '../../../api/tipos'
import { FotoDaLoja } from '../../comum/FotoDaLoja'
import { movimentoAgora, useMovimento } from '../../vivo/modoLeve'

const CURVA = 'cubic-bezier(.2,.8,.2,1)'

function Camada({
  produto,
  sizes,
  prioridade,
  entrada,
  duracaoMs,
  aoCobrir,
}: {
  produto: ProdutoPublico
  sizes: string
  prioridade: boolean
  /** Nulo: já está na tela. */
  entrada: Keyframe[] | null
  duracaoMs: number
  aoCobrir(): void
}) {
  const camada = useRef<HTMLSpanElement>(null)
  const cobrir = useRef(aoCobrir)
  useEffect(() => {
    cobrir.current = aoCobrir
  })
  const espera = entrada !== null
  const quadros = useRef(entrada)

  useEffect(() => {
    const elemento = camada.current
    if (!espera || !elemento) return
    let vale = true
    let animacao: Animation | undefined
    const acabou = () => {
      if (vale) cobrir.current()
    }
    const entrar = () => {
      if (!vale) return
      elemento.removeAttribute('data-espera')
      const leve = movimentoAgora() === 'leve'
      animacao = elemento.animate?.(leve ? [{ opacity: 0 }, { opacity: 1 }] : quadros.current, {
        duration: leve ? 200 : duracaoMs,
        easing: CURVA,
      })
      if (animacao) animacao.finished.then(acabou, acabou)
      else acabou()
    }
    // A foto entra já pronta para desenhar. Se não abrir, entra o desenho de flor.
    const foto = elemento.querySelector('img')
    if (foto?.decode) foto.decode().then(entrar, entrar)
    else entrar()
    return () => {
      vale = false
      animacao?.cancel()
    }
  }, [espera, duracaoMs])

  return (
    <span ref={camada} className="foto-que-troca" data-espera={espera || undefined}>
      <FotoDaLoja id={produto.fotoId} sizes={sizes} prioridade={prioridade} tamanhoDaFlor={120} />
    </span>
  )
}

/**
 * A foto do produto escolhido. A nova entra por cima da que já está inteira, e só então a antiga
 * sai: nunca há mais de duas, por mais rápido que a pessoa toque.
 */
export function FotoQueTroca({
  produto,
  sizes,
  prioridade = false,
  entrada,
  duracaoMs,
}: {
  produto: ProdutoPublico
  sizes: string
  prioridade?: boolean
  entrada: Keyframe[]
  duracaoMs: number
}) {
  const parado = useMovimento() === 'parado'
  const [firme, setFirme] = useState(produto)
  const troca = produto.id !== firme.id
  if (troca && parado) setFirme(produto)
  const camadas = troca && !parado ? [firme, produto] : [produto]
  return camadas.map((camada) => (
    <Camada
      key={camada.id}
      produto={camada}
      sizes={sizes}
      prioridade={prioridade && !troca}
      entrada={camada === produto && troca && !parado ? entrada : null}
      duracaoMs={duracaoMs}
      aoCobrir={() => setFirme(produto)}
    />
  ))
}
