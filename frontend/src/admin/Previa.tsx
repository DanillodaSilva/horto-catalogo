import type { HortoDetalhe, Visual } from '../api/tipos'
import { PaginaInicial } from '../loja/PaginaInicial'
import { PRODUTOS_DE_EXEMPLO } from './exemplos'

/** O site do horto com o visual que está no formulário. São os mesmos componentes do site. */
export function Previa({ horto, visual }: { horto: HortoDetalhe; visual: Visual }) {
  const { nome, cidade, whatsapp, diasSemana, produtosPrevia } = horto
  const temProdutos = produtosPrevia.length > 0
  return (
    <div className="max-editor:sticky max-editor:top-[62px] max-editor:z-3 max-editor:order-first max-editor:bg-fundo max-editor:pt-2 max-editor:pb-3 editor:sticky editor:top-[84px]">
      <p className="mx-auto mb-2.5 text-center text-apoio text-suave max-editor:hidden">
        Prévia ao vivo{temProdutos ? '' : ', com produtos de exemplo'}
      </p>
      <div
        role="region"
        aria-label="Prévia do site"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- rola sozinha: o teclado precisa alcançar.
        tabIndex={0}
        className="sem-barra-de-rolagem relative mx-auto h-[min(300px,38vh)] w-full max-w-[390px] overflow-y-auto rounded-[24px] border-6 border-papel shadow-[0_0_0_1px_var(--linha),0_14px_34px_#46372930] editor:h-[min(700px,calc(100vh-170px))] editor:rounded-[32px] editor:border-8"
      >
        <PaginaInicial
          previa
          loja={{
            nome,
            cidade,
            whatsapp,
            diasSemana,
            visual,
            produtos: temProdutos ? produtosPrevia : PRODUTOS_DE_EXEMPLO,
          }}
        />
      </div>
    </div>
  )
}
