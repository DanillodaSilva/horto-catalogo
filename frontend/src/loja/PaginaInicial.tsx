import { Flower2 } from 'lucide-react'
import { useRef } from 'react'
import { Botao } from '../componentes/Botao'
import { Busca } from '../componentes/Campo'
import { Chips } from '../componentes/Chips'
import { Tema } from '../componentes/Tema'
import { Vazio } from '../componentes/Vazio'
import { contar } from '../util/texto'
import { categoriasComProduto, type Filtro, filtrar, type LojaDaPagina, SEM_FILTRO } from './filtro'
import { Rodape, Topo } from './Moldura'
import { FotoDeAbertura, GradeDeProdutos, Titulo } from './partes'

interface Abertura {
  visual: LojaDaPagina['visual']
  previa: boolean
  /** Sem produto não há para onde rolar: o botão não aparece. */
  aoVerFlores: (() => void) | null
}

function Capa({ visual, previa, aoVerFlores }: Abertura) {
  return (
    <section className="relative grid min-h-[clamp(330px,44cqi,500px)] items-center bg-faixa">
      <FotoDeAbertura
        id={visual.capaId}
        sizes={previa ? '390px' : '100vw'}
        flor={Flower2}
        tamanhoDaFlor={120}
        classeDaFlor="absolute top-1/2 left-3/4 hidden -translate-1/2 @3xl:block"
      />
      <div className="relative mx-[var(--margem)] my-6 grid max-w-[430px] justify-items-start gap-3.5 rounded-caixa bg-papel/90 p-[26px]">
        <Titulo previa={previa} className="text-h1">
          {visual.frase}
        </Titulo>
        {visual.apoio && <p className="wrap-anywhere">{visual.apoio}</p>}
        {aoVerFlores && <Botao onClick={aoVerFlores}>Ver as flores</Botao>}
      </div>
    </section>
  )
}

function FaixaDeFrase({ visual, previa }: Abertura) {
  return (
    <section className="px-margem grid gap-1.5 bg-faixa py-[22px]">
      <Titulo previa={previa} className="text-h1-vitrine">
        {visual.frase}
      </Titulo>
      {visual.apoio && <p className="wrap-anywhere">{visual.apoio}</p>}
    </section>
  )
}

function Arco({ visual, previa, aoVerFlores }: Abertura) {
  return (
    <section className="px-margem grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] items-center gap-[clamp(20px,4cqi,56px)] py-[clamp(24px,5cqi,60px)]">
      <div className="relative mx-auto grid aspect-4/5 max-h-[560px] w-[min(100%,430px)] place-items-center overflow-hidden rounded-[999px_999px_18px_18px] bg-faixa">
        <FotoDeAbertura
          id={visual.capaId}
          sizes={previa ? '358px' : '(min-width: 460px) 430px, 92vw'}
          flor={Flower2}
          tamanhoDaFlor={96}
        />
      </div>
      <div className="grid justify-items-start gap-[18px]">
        <Titulo previa={previa} className="text-h1-revista">
          {visual.frase}
        </Titulo>
        {visual.apoio && <p className="wrap-anywhere">{visual.apoio}</p>}
        {aoVerFlores && <Botao onClick={aoVerFlores}>Ver as flores</Botao>}
      </div>
    </section>
  )
}

function SobreNos({ texto }: { texto: string | null }) {
  return texto ? (
    <section className="px-margem grid justify-items-start gap-3 bg-faixa py-[clamp(30px,5cqi,56px)]">
      <h2>Sobre nós</h2>
      <p className="whitespace-pre-line wrap-anywhere">{texto}</p>
    </section>
  ) : null
}

function Catalogo({
  loja: { produtos, visual },
  filtro,
  aoFiltrar,
  previa,
}: {
  loja: LojaDaPagina
  filtro: Filtro
  aoFiltrar: (filtro: Filtro) => void
  previa: boolean
}) {
  if (!produtos.length) {
    return <Vazio texto="Esta loja está preparando o catálogo. Volte em breve." />
  }
  const categorias = categoriasComProduto(produtos)
  const temCategoria = categorias.some(({ valor }) => valor === filtro.categoria)
  const encontrados = filtrar(produtos, filtro)
  const revista = visual.modelo === 'REVISTA'
  return (
    <>
      <div className="mb-[22px] grid gap-3.5">
        <Busca
          rotulo="Buscar flor ou planta"
          valor={filtro.busca}
          aoMudar={(busca) => aoFiltrar({ ...filtro, busca })}
        />
        <Chips
          rotulo="Categorias"
          opcoes={[{ valor: 'TUDO', rotulo: 'Tudo' }, ...categorias]}
          valor={temCategoria ? filtro.categoria : 'TUDO'}
          aoMudar={(categoria) => aoFiltrar({ ...filtro, categoria })}
        />
        {!previa && (
          <p className="sr-only" role="status">
            {contar(encontrados.length, 'produto', 'produtos')}
          </p>
        )}
      </div>
      {encontrados.length ? (
        <GradeDeProdutos
          produtos={encontrados}
          desencontrada={revista}
          primeiros={revista || previa ? 0 : 4}
          previa={previa}
        />
      ) : (
        <Vazio texto="Nada por aqui. Tente outra palavra ou categoria." />
      )}
    </>
  )
}

const ABERTURAS = { CAPA: Capa, VITRINE: FaixaDeFrase, REVISTA: Arco }
const nada = () => undefined

/**
 * A página inicial da loja, no modelo escolhido.
 *
 * No site, desenha só o miolo: topo e rodapé são da moldura de todas as telas.
 * Com `previa`, desenha a página inteira com o tema da loja, sem links, sem ids e sem foco.
 */
export function PaginaInicial({
  loja,
  filtro = SEM_FILTRO,
  aoFiltrar = nada,
  previa = false,
}: {
  loja: LojaDaPagina
  filtro?: Filtro
  aoFiltrar?: (filtro: Filtro) => void
  previa?: boolean
}) {
  const catalogo = useRef<HTMLElement>(null)
  const { visual } = loja
  const Abertura = ABERTURAS[visual.modelo]
  const revista = visual.modelo === 'REVISTA'

  function verFlores() {
    const parado = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    catalogo.current?.scrollIntoView({ behavior: parado ? 'auto' : 'smooth' })
  }

  const miolo = (
    <>
      <Abertura
        visual={visual}
        previa={previa}
        aoVerFlores={loja.produtos.length ? verFlores : null}
      />
      {revista && <SobreNos texto={visual.sobre} />}
      <section ref={catalogo} className="px-margem pt-7 pb-12">
        <Catalogo loja={loja} filtro={filtro} aoFiltrar={aoFiltrar} previa={previa} />
      </section>
      {!revista && <SobreNos texto={visual.sobre} />}
    </>
  )
  if (!previa) return miolo

  return (
    <Tema visual={visual} className="@container min-h-full">
      <div inert>
        <Topo loja={loja} unidades={0} previa />
        {miolo}
        <Rodape loja={loja} previa />
      </div>
    </Tema>
  )
}
