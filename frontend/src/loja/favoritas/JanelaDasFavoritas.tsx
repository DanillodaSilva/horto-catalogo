import { useEffect, useRef } from 'react'
import { formatarPreco } from '../../util/preco'
import { BotaoDaLoja } from '../comum/Botao'
import { FotoDaLoja } from '../comum/FotoDaLoja'
import { Janela } from '../comum/Janela'
import { useLoja } from '../comum/useLoja'
import { Coracao } from '../vivo/Coracao'
import { useFavoritas } from './favoritas'

export function Favoritas({ aoFechar }: { aoFechar(): void }) {
  const { loja, porNaSacola } = useLoja()
  const { ids } = useFavoritas()
  const produtos = ids.flatMap((id) => loja.produtos.filter((produto) => produto.id === id))
  const conteudo = useRef<HTMLDivElement>(null)
  const { length } = produtos

  // Tirar uma flor apaga a linha dela, com o botão que tinha o foco.
  useEffect(() => {
    const janela = conteudo.current?.closest('dialog')
    if (janela && !janela.contains(document.activeElement)) janela.querySelector('h2')?.focus()
  }, [length])

  return (
    <Janela aberta titulo="Suas favoritas" className="favoritas" aoFechar={aoFechar}>
      <div ref={conteudo}>
      <p className="nota">Guardadas neste aparelho.</p>
      {produtos.length ? (
        <ul>
          {produtos.map((produto) => (
            <li key={produto.id}>
              <span className="favorita-foto">
                <FotoDaLoja id={produto.fotoId} sizes="78px" tamanhoDaFlor={34} />
              </span>
              <p className="favorita-nome">
                <strong>{produto.nome}</strong>
                {formatarPreco(produto.precoCentavos)}
              </p>
              <div className="favorita-acoes">
                {produto.emFalta ? (
                  <span className="selo-em-falta">Em falta</span>
                ) : (
                  <BotaoDaLoja
                    className="baixo"
                    aria-label={`Pôr na sacola: ${produto.nome}`}
                    onClick={(evento) => {
                      const linha = evento.currentTarget.closest('li')
                      porNaSacola(produto, 1, linha?.querySelector('.favorita-foto'))
                      aoFechar()
                    }}
                  >
                    Pôr na sacola
                  </BotaoDaLoja>
                )}
                <Coracao produtoId={produto.id} nome={produto.nome} className="de-janela" />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p>Toque no coração de uma flor para guardar aqui.</p>
      )}
      </div>
    </Janela>
  )
}
