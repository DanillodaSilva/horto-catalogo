import { useRef, useState } from 'react'
import type { ProdutoPublico } from '../../api/tipos'
import { formatarPreco } from '../../util/preco'
import { Coracao } from '../vivo/Coracao'
import { BotaoDaLoja } from './Botao'
import { FotoDaLoja } from './FotoDaLoja'
import { Janela } from './Janela'
import { Quantidade } from './Quantidade'
import { marcarFechamento } from './toqueDuplo'
import { useLoja } from './useLoja'

export function JanelaDoProduto({
  produto,
  aoFechar,
}: {
  produto: ProdutoPublico
  aoFechar(): void
}) {
  const { porNaSacola } = useLoja()
  const [quantidade, setQuantidade] = useState(1)
  const foto = useRef<HTMLDivElement>(null)
  /** A janela leva um instante para fechar: o segundo toque não põe de novo. */
  const posto = useRef(false)
  const { id, nome, descricao, tamanho, cuidados, precoCentavos, fotoId, emFalta } = produto
  return (
    <Janela aberta titulo={nome} semCabecalho className="produto" aoFechar={aoFechar}>
      {(ligacao) => (
        <article className="produto-partes">
          <div ref={foto} className="produto-foto" data-em-falta={emFalta || undefined}>
            <FotoDaLoja id={fotoId} alt={nome} sizes="(max-width: 760px) 92vw, 500px" prioridade />
            {emFalta && <span className="selo-em-falta">Em falta</span>}
          </div>
          <div className="produto-texto">
            <h2 {...ligacao}>{nome}</h2>
            {descricao && <p className="com-linhas">{descricao}</p>}
            {(tamanho || cuidados) && (
              <dl>
                {tamanho && (
                  <div>
                    <dt>Tamanho</dt>
                    <dd>{tamanho}</dd>
                  </div>
                )}
                {cuidados && (
                  <div>
                    <dt>Cuidados</dt>
                    <dd>{cuidados}</dd>
                  </div>
                )}
              </dl>
            )}
            <p className="produto-preco">
              {formatarPreco(precoCentavos * (emFalta ? 1 : quantidade))}
            </p>
            {!emFalta && <Quantidade valor={quantidade} aoMudar={setQuantidade} />}
            <div className="produto-acoes">
              <BotaoDaLoja
                disabled={emFalta}
                onClick={() => {
                  if (posto.current) return
                  posto.current = true
                  porNaSacola(produto, quantidade, foto.current)
                  marcarFechamento()
                  aoFechar()
                }}
              >
                {emFalta ? 'Em falta no momento' : 'Colocar na sacola'}
              </BotaoDaLoja>
              <Coracao produtoId={id} nome={nome} className="de-janela" />
            </div>
          </div>
        </article>
      )}
    </Janela>
  )
}
