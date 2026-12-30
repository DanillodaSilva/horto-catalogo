import { useId, useRef } from 'react'
import { FotoDaLoja } from '../../comum/FotoDaLoja'
import { useAVista } from '../../comum/useAVista'
import { useLoja } from '../../comum/useLoja'
import { mudarDados, SEM_DADOS, useDadosDaCompra } from '../../sacola/estado'
import { LIMITES } from '../../sacola/validacao'
import { movimentoAgora } from '../../vivo/modoLeve'
import { IDEIAS_DE_CARTAO } from './escolhas'

const LETRAS_DO_BILHETE_CHEIO = 80
// Somado à inclinação do bilhete, que muda com o foco na seção.
const BALANCO = [
  { transform: 'scale(.94)' },
  { transform: 'rotate(6deg) scale(1.05)' },
  { transform: 'none' },
]

/** O cartão do buquê, escrito ao vivo. É o mesmo campo "Mensagem" da sacola. */
export function Cartao() {
  const { loja, previa } = useLoja()
  const dados = useDadosDaCompra()
  const { cartao } = previa ? SEM_DADOS : dados
  const id = useId()
  const bilhete = useRef<HTMLDivElement>(null)
  const secao = useRef<HTMLElement>(null)
  // A letra manuscrita só baixa quando o cartão aparece: antes, ela atrasaria a primeira tela.
  const visto = useAVista(secao, 0.02)
  const comFoto = loja.produtos.filter(({ fotoId }) => fotoId)

  function usarIdeia(texto: string) {
    mudarDados({ cartao: texto })
    if (movimentoAgora() !== 'parado') {
      bilhete.current?.animate?.(BALANCO, { duration: 480, easing: 'ease-out' })
    }
  }

  return (
    <section ref={secao} id="cartao" className="bilhete-secao" data-visto={visto || undefined}>
      <div>
        <h2>O cartão fala por você</h2>
        <p>Escreva aqui e veja como fica. Ele vai junto com o buquê.</p>
        <label htmlFor={id}>Sua mensagem</label>
        <textarea
          id={id}
          rows={3}
          maxLength={LIMITES.cartao}
          value={cartao}
          onChange={(evento) => mudarDados({ cartao: evento.target.value })}
        />
        <div className="bilhete-ideias" role="group" aria-label="Ideias de mensagem">
          {IDEIAS_DE_CARTAO.map((ideia) => (
            <button key={ideia.valor} type="button" onClick={() => usarIdeia(ideia.cartao)}>
              {ideia.rotulo}
            </button>
          ))}
        </div>
      </div>
      <div className="bilhete-mesa">
        <div className="bilhete-foto">
          <FotoDaLoja
            id={(comFoto[1] ?? comFoto[0])?.fotoId ?? null}
            sizes="(max-width: 860px) 60vw, 560px"
          />
        </div>
        <div
          ref={bilhete}
          className="bilhete"
          data-cheio={cartao.length > LETRAS_DO_BILHETE_CHEIO || undefined}
          aria-hidden="true"
        >
          {cartao || 'Escreva algo bonito aqui'}
        </div>
      </div>
    </section>
  )
}
