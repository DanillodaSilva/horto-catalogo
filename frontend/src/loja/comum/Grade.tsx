import { Plus } from 'lucide-react'
import { type CSSProperties, memo, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ProdutoPublico } from '../../api/tipos'
import { classes } from '../../componentes/estilos'
import { formatarPreco } from '../../util/preco'
import { contar } from '../../util/texto'
import { categoriasComProduto, type Filtro, filtrar, SEM_FILTRO } from '../filtro'
import { Coracao } from '../vivo/Coracao'
import { useMovimento } from '../vivo/modoLeve'
import { BotaoDaLoja } from './Botao'
import { FotoDaLoja } from './FotoDaLoja'
import { useLoja } from './useLoja'

const POR_VEZ = 12

export interface CartoesLargos {
  /** O desenho se repete a cada tantos cartões. */
  cada: number
  /** Posições largas dentro da repetição, a partir de 1. */
  posicoes: readonly number[]
}

// Menos que a largura real no celular: 480 px já bastam ali, sem baixar a de 1200.
const LARGURAS = {
  4: { comum: '(max-width: 900px) 40vw, 295px', largo: '(max-width: 900px) 92vw, 610px' },
  3: { comum: '(max-width: 900px) 40vw, 400px', largo: '(max-width: 900px) 92vw, 820px' },
}

/** Sem redesenhar quando só a busca mudou. */
const Cartao = memo(function Cartao({
  produto,
  largo,
  colunas,
  indice,
}: {
  produto: ProdutoPublico
  largo: boolean
  colunas: 3 | 4
  indice: number
}) {
  const { abrirProduto, porNaSacola } = useLoja()
  const { id, nome, fotoId, precoCentavos, emFalta } = produto
  return (
    <li
      className="cartao"
      data-produto={id}
      data-largo={largo || undefined}
      data-em-falta={emFalta || undefined}
      style={{ '--atraso': `${(indice % colunas) * 70}ms` } as CSSProperties}
    >
      {/* Repete a ação do nome: fica fora do teclado e do leitor de tela. */}
      <button
        type="button"
        className="cartao-foto"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => abrirProduto(id)}
      >
        <span className="cortina">
          <FotoDaLoja id={fotoId} sizes={LARGURAS[colunas][largo ? 'largo' : 'comum']} />
        </span>
      </button>
      {emFalta && <span className="selo-em-falta">Em falta</span>}
      <Coracao produtoId={id} nome={nome} />
      <h3>
        <button type="button" onClick={() => abrirProduto(id)}>
          {nome}
        </button>
      </h3>
      <div className="cartao-linha">
        <b>{formatarPreco(precoCentavos)}</b>
        {!emFalta && (
          <button
            type="button"
            className="mais"
            aria-label={`Colocar ${nome} na sacola`}
            onClick={(evento) =>
              porNaSacola(
                produto,
                1,
                evento.currentTarget.closest('.cartao')?.querySelector('.cartao-foto'),
              )
            }
          >
            <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        )}
      </div>
    </li>
  )
})

/** Cada cartão sobe como cortina uma vez, quando 12% dele aparece. */
function useCortinas(lista: RefObject<HTMLUListElement | null>, quantos: number) {
  const parado = useMovimento() === 'parado'
  useLayoutEffect(() => {
    const elemento = lista.current
    const janela = elemento?.ownerDocument.defaultView
    if (!elemento || !janela?.IntersectionObserver) return
    const novos = [...elemento.querySelectorAll<HTMLElement>('.cartao:not([data-visto])')]
    if (!novos.length) return
    if (parado) {
      // Já estão na tela: ligar as animações depois não os faz entrar de novo.
      for (const cartao of novos) cartao.dataset.visto = 'pronto'
      return
    }
    const observador = new janela.IntersectionObserver(
      (entradas) => {
        for (const { isIntersecting, target } of entradas) {
          if (!isIntersecting) continue
          observador.unobserve(target)
          ;(target as HTMLElement).dataset.visto = 'agora'
        }
      },
      { threshold: 0.12 },
    )
    for (const cartao of novos) {
      cartao.dataset.visto = 'espera'
      observador.observe(cartao)
    }
    return () => {
      observador.disconnect()
      // Quem ainda esperava entra na próxima leva.
      for (const cartao of novos) {
        if (cartao.dataset.visto === 'espera') delete cartao.dataset.visto
      }
    }
  }, [lista, quantos, parado])
}

/**
 * O catálogo, na seção de id "flores": categorias, busca e "Ver mais" acima de 12 produtos.
 */
export function Grade({
  produtos,
  titulo,
  comFiltro = true,
  colunas = 4,
  largas,
}: {
  produtos: readonly ProdutoPublico[]
  titulo?: string
  comFiltro?: boolean
  colunas?: 3 | 4
  largas?: CartoesLargos
}) {
  const { previa } = useLoja()
  const [filtro, setFiltro] = useState<Filtro>(SEM_FILTRO)
  const [visiveis, setVisiveis] = useState(POR_VEZ)
  const lista = useRef<HTMLUListElement>(null)
  const focarEm = useRef<number | null>(null)

  const categorias = categoriasComProduto(produtos)
  const encontrados = comFiltro ? filtrar(produtos, filtro) : produtos
  const mostrados = encontrados.slice(0, visiveis)
  const categoria = categorias.some(({ valor }) => valor === filtro.categoria)
    ? filtro.categoria
    : 'TUDO'
  useCortinas(lista, mostrados.length)

  useEffect(() => {
    if (focarEm.current === null) return
    const novo = lista.current?.children[focarEm.current]
    focarEm.current = null
    novo?.querySelector<HTMLElement>('h3 button')?.focus()
  }, [visiveis])

  function mudarFiltro(mudanca: Partial<Filtro>) {
    setFiltro({ ...filtro, ...mudanca })
    setVisiveis(POR_VEZ)
  }

  return (
    <section id="flores" className="flores">
      {(titulo || comFiltro) && (
        <div className="flores-topo">
          {titulo && <h2>{titulo}</h2>}
          {comFiltro && produtos.length > 0 && (
            <div className="filtros">
              {produtos.length > POR_VEZ && (
                <input
                  type="search"
                  className="busca"
                  placeholder="Buscar flor ou planta"
                  aria-label="Buscar flor ou planta"
                  value={filtro.busca}
                  onChange={(evento) => mudarFiltro({ busca: evento.target.value })}
                />
              )}
              {categorias.length > 1 && (
                <div role="group" aria-label="Categorias" className="chips">
                  {[{ valor: 'TUDO' as const, rotulo: 'Todas' }, ...categorias].map((opcao) => (
                    <button
                      key={opcao.valor}
                      type="button"
                      className="chip"
                      aria-pressed={opcao.valor === categoria}
                      onClick={() => mudarFiltro({ categoria: opcao.valor })}
                    >
                      {opcao.rotulo}
                    </button>
                  ))}
                </div>
              )}
              <p className="so-leitor" role={previa ? undefined : 'status'}>
                {contar(encontrados.length, 'produto', 'produtos')}
              </p>
            </div>
          )}
        </div>
      )}
      {produtos.length === 0 ? (
        <p className="flores-vazio">Esta loja está preparando o catálogo. Volte em breve.</p>
      ) : encontrados.length === 0 ? (
        <p className="flores-vazio">Nada por aqui. Tente outra palavra ou categoria.</p>
      ) : (
        <ul ref={lista} className={classes('grade', colunas === 3 && 'de-tres')}>
          {mostrados.map((produto, indice) => (
            <Cartao
              key={produto.id}
              produto={produto}
              indice={indice}
              colunas={colunas}
              largo={largas?.posicoes.includes((indice % largas.cada) + 1) ?? false}
            />
          ))}
        </ul>
      )}
      {encontrados.length > visiveis && (
        <BotaoDaLoja
          variante="contorno"
          className="ver-mais"
          onClick={() => {
            focarEm.current = visiveis
            setVisiveis(visiveis + POR_VEZ)
          }}
        >
          Ver mais
        </BotaoDaLoja>
      )}
    </section>
  )
}
