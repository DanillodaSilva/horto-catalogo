import { useState } from 'react'
import { useParams } from 'react-router'
import type { LojaPublica, ProdutoPublico } from '../api/tipos'
import { avisar } from '../componentes/avisar'
import { Botao } from '../componentes/Botao'
import { Foto } from '../componentes/Foto'
import { classes } from '../componentes/estilos'
import { Quantidade } from '../componentes/Quantidade'
import { Selo } from '../componentes/Selo'
import { Vazio } from '../componentes/Vazio'
import { Voltar } from '../componentes/Voltar'
import { nomeDaCategoria } from '../util/categorias'
import { formatarPreco } from '../util/preco'
import { useTitulo } from '../util/titulo'
import { itensAgora, trocarItens } from './guardado'
import { colocar, type ResultadoDeColocar } from './lista'
import { GradeDeProdutos, VerAsFlores } from './partes'

const AVISOS: Record<ResultadoDeColocar, [string, number?]> = {
  colocado: ['Está na sua lista'],
  maximo: ['O máximo é 20 de cada. Sua lista ficou com 20.', 5000],
  cheia: ['Sua lista já tem 20 produtos diferentes. Tire um para colocar outro.', 5000],
}

/** Até 4: primeiro os da mesma categoria, sem os em falta. */
function combinam(produto: ProdutoPublico, todos: readonly ProdutoPublico[]) {
  const outros = todos.filter(({ id, emFalta }) => id !== produto.id && !emFalta)
  const igual = (outro: ProdutoPublico) => outro.categoria === produto.categoria
  return [...outros.filter(igual), ...outros.filter((outro) => !igual(outro))].slice(0, 4)
}

function Detalhe({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="grid grid-cols-[90px_1fr]">
      <dt className="font-bold">{titulo}</dt>
      <dd className="wrap-anywhere">{texto}</dd>
    </div>
  )
}

export function PaginaDoProduto({ loja }: { loja: LojaPublica }) {
  const { id } = useParams()
  const produto = loja.produtos.find((candidato) => String(candidato.id) === id)
  if (!produto) return <ProdutoAusente loja={loja} />
  // A chave zera a quantidade ao passar de um produto para outro.
  return <Produto key={produto.id} loja={loja} produto={produto} />
}

function ProdutoAusente({ loja }: { loja: LojaPublica }) {
  useTitulo('Produto fora do catálogo', loja.nome)
  return (
    <section className="px-margem pt-7 pb-[110px]">
      <Vazio
        principal
        titulo="Este produto não está mais no catálogo"
        texto="Veja o que a loja tem hoje."
      >
        <VerAsFlores />
      </Vazio>
    </section>
  )
}

function Produto({ loja, produto }: { loja: LojaPublica; produto: ProdutoPublico }) {
  const [quantidade, setQuantidade] = useState(1)
  const { nome, categoria, precoCentavos, descricao, tamanho, cuidados, fotoId, emFalta } = produto
  const outros = combinam(produto, loja.produtos)
  useTitulo(nome, loja.nome)

  function porNaLista() {
    const { itens, resultado } = colocar(itensAgora(), produto, quantidade)
    if (resultado !== 'cheia') {
      trocarItens(itens)
      setQuantidade(1)
    }
    avisar(...AVISOS[resultado])
  }

  return (
    <section className="px-margem pt-7 pb-[110px]">
      <Voltar para="/">Voltar à loja</Voltar>
      <div className="mt-3 mb-12 grid grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] items-start gap-[clamp(20px,4cqi,52px)]">
        <Foto
          id={fotoId}
          alt={nome}
          tamanho="grande"
          sizes="(min-width: 1180px) 566px, (min-width: 768px) 48vw, 92vw"
          prioridade
          apagada={emFalta}
          className="aspect-9/10 max-h-[620px] w-full rounded-caixa"
        />
        <div className="grid justify-items-start gap-4">
          <Selo tom={emFalta ? 'ruim' : 'normal'}>
            {emFalta ? 'Em falta' : nomeDaCategoria(categoria)}
          </Selo>
          <h1 className="wrap-anywhere">{nome}</h1>
          <p
            className={classes(
              'text-preco-grande font-bold',
              emFalta ? 'text-suave' : 'text-preco',
            )}
          >
            {formatarPreco(precoCentavos)}
          </p>
          {descricao && <p className="whitespace-pre-line wrap-anywhere">{descricao}</p>}
          <div className="flex flex-wrap items-center gap-3">
            {!emFalta && <Quantidade valor={quantidade} aoMudar={setQuantidade} />}
            <Botao disabled={emFalta} onClick={porNaLista}>
              {emFalta ? 'Em falta no momento' : 'Colocar na lista'}
            </Botao>
          </div>
          {(tamanho || cuidados) && (
            <dl className="grid w-full gap-2.5 border-t border-linha pt-4">
              {tamanho && <Detalhe titulo="Tamanho" texto={tamanho} />}
              {cuidados && <Detalhe titulo="Cuidados" texto={cuidados} />}
            </dl>
          )}
        </div>
      </div>
      {outros.length > 0 && (
        <>
          <h2 className="mb-[18px]">Combina também</h2>
          <GradeDeProdutos produtos={outros} />
        </>
      )}
    </section>
  )
}
