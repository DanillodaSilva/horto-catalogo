import { type CSSProperties, useId, useRef, useState } from 'react'
import type { RitmoDoClube, TamanhoDoClube } from '../../api/tipos'
import { formatarPreco } from '../../util/preco'
import { contar } from '../../util/texto'
import { BotaoDaLoja } from '../comum/Botao'
import { FotoDaLoja } from '../comum/FotoDaLoja'
import { useAVista } from '../comum/useAVista'
import { useLoja } from '../comum/useLoja'
import { RITMOS, valorDoClube } from './calculo'

const LEGENDAS: Record<RitmoDoClube, readonly string[]> = {
  SEMANAL: ['Primeira semana', 'Segunda semana', 'Terceira semana', 'Quarta semana'],
  QUINZENAL: ['Primeira quinzena', 'Segunda quinzena'],
  MENSAL: ['Uma vez por mês'],
}

/** Assinatura de flores, na seção de id "assinatura". Não existe se a loja não oferece. */
export function Clube({ titulo, apoio }: { titulo: string; apoio: string }) {
  const { loja, porAssinatura } = useLoja()
  const id = useId()
  const baralho = useRef<HTMLDivElement>(null)
  const apareceu = useAVista(baralho, 0.2)
  const [ritmo, setRitmo] = useState<RitmoDoClube>('SEMANAL')
  const [escolhido, setEscolhido] = useState<TamanhoDoClube | null>(null)
  const { clube } = loja
  if (!clube?.tamanhos.length) return null

  const { tamanhos } = clube
  // Começa no do meio. O que a pessoa marcou pode ter saído da oferta.
  const inicial = tamanhos.find(({ tamanho }) => tamanho === 'M') ?? tamanhos[0]
  const tamanho = tamanhos.find((opcao) => opcao.tamanho === escolhido) ?? inicial
  const valor = tamanho && valorDoClube(clube, tamanho.tamanho, ritmo)
  if (!tamanho || !valor) return null

  const comFoto = loja.produtos.filter(({ fotoId }) => fotoId).slice(0, 4)
  const legendas = LEGENDAS[ritmo]
  const meio = (legendas.length - 1) / 2
  return (
    <section id="assinatura" className="clube">
      <div className="clube-escolhas">
        <h2>{titulo}</h2>
        <p className="clube-apoio">{apoio}</p>
        <fieldset className="clube-ritmos">
          <legend className="so-leitor">Ritmo</legend>
          {RITMOS.map((opcao) => (
            <label key={opcao.valor}>
              <input
                type="radio"
                name={`${id}-ritmo`}
                checked={opcao.valor === ritmo}
                onChange={() => setRitmo(opcao.valor)}
              />
              {opcao.rotulo}
            </label>
          ))}
        </fieldset>
        <fieldset className="clube-tamanhos">
          <legend className="so-leitor">Tamanho</legend>
          {tamanhos.map((opcao) => (
            <label key={opcao.tamanho}>
              <input
                type="radio"
                name={`${id}-tamanho`}
                checked={opcao.tamanho === tamanho.tamanho}
                onChange={() => setEscolhido(opcao.tamanho)}
              />
              <span>
                {opcao.nome}
                {opcao.apoio && <small>{opcao.apoio}</small>}
              </span>
              <span>
                {formatarPreco(valorDoClube(clube, opcao.tamanho, ritmo)?.entregaCentavos ?? 0)}
              </span>
            </label>
          ))}
        </fieldset>
        <div className="clube-total">
          <p aria-live="polite">
            <strong>{formatarPreco(valor.mensalCentavos)}</strong>
            <span>por mês, {contar(valor.entregas, 'entrega', 'entregas')}</span>
          </p>
          <BotaoDaLoja
            onClick={() =>
              porAssinatura(tamanho.tamanho, ritmo, baralho.current?.querySelector('.carta'))
            }
          >
            Assinar
          </BotaoDaLoja>
        </div>
      </div>
      <div ref={baralho} className="baralho" aria-hidden="true">
        {apareceu &&
          legendas.map((legenda, indice) => {
            const k = indice - meio
            const desvio = {
              '--dx': `${k * (legendas.length === 4 ? 15 : 26)}%`,
              '--dy': `${Math.abs(k) * 5 + k * 4}%`,
              '--giro': `${k * 8}deg`,
              '--atraso': `${indice * 110}ms`,
            } as CSSProperties
            return (
              <figure key={`${ritmo}-${indice}`} className="carta" style={desvio}>
                <FotoDaLoja
                  id={comFoto[indice % Math.max(1, comFoto.length)]?.fotoId ?? null}
                  sizes="(max-width: 860px) 50vw, 340px"
                />
                <figcaption>{legenda}</figcaption>
              </figure>
            )
          })}
      </div>
    </section>
  )
}
