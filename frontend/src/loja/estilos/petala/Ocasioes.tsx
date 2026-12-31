import { useState } from 'react'
import { formatarPreco } from '../../../util/preco'
import { BotaoDaLoja } from '../../comum/Botao'
import { useLoja } from '../../comum/useLoja'
import { dadosDaCompra, mudarDados } from '../../sacola/estado'
import { FotoQueTroca } from './FotoQueTroca'
import { escolhasDaLoja, faixaSome } from './escolhas'

const CIRCULO_DA_ESQUERDA = [
  { clipPath: 'circle(0% at 0% 50%)', transform: 'scale(1.15)' },
  { clipPath: 'circle(150% at 0% 50%)', transform: 'none' },
]

/** "As flores são para": a ocasião escolhe o produto. Sem ocasiões marcadas, os mais novos. */
export function Ocasioes() {
  const { loja, abrirProduto } = useLoja()
  const [valor, setValor] = useState<string | null>(null)
  const { porOcasiao, escolhas } = escolhasDaLoja(loja.produtos)
  const escolha = escolhas.find((opcao) => opcao.valor === valor) ?? escolhas[0]
  if (!escolha) return null
  const { produto, cartao } = escolha

  return (
    <section
      id="ocasiao"
      className="ocasioes"
      data-faixa-some={faixaSome(loja.visual.cores) || undefined}
    >
      <div className="ocasioes-escolha">
        <h2>{porOcasiao ? 'As flores são para' : 'Acabaram de chegar'}</h2>
        <ul data-nomes={!porOcasiao || undefined}>
          {escolhas.map((opcao) => (
            <li key={opcao.valor}>
              <button
                type="button"
                aria-pressed={opcao === escolha}
                onClick={() => setValor(opcao.valor)}
              >
                {opcao.rotulo}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="ocasioes-palco">
        <FotoQueTroca
          produto={produto}
          sizes="(max-width: 860px) 70vw, 50vw"
          entrada={CIRCULO_DA_ESQUERDA}
          duracaoMs={850}
        />
        <div className="ocasioes-sugestao">
          <p aria-live="polite">
            <strong>{produto.nome}</strong>
            {formatarPreco(produto.precoCentavos)}
          </p>
          <BotaoDaLoja
            onClick={() => {
              if (cartao && !dadosDaCompra().cartao) mudarDados({ cartao })
              abrirProduto(produto.id)
            }}
          >
            {porOcasiao ? 'Ver buquê' : 'Ver produto'}
          </BotaoDaLoja>
        </div>
      </div>
    </section>
  )
}
