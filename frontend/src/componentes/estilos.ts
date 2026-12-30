/** Classes usadas em mais de um componente ou em elementos diferentes (link e botão). */

export function classes(...partes: (string | false | null | undefined)[]) {
  return partes.filter(Boolean).join(' ')
}

export type VarianteDoBotao = 'cheio' | 'sol' | 'contorno' | 'texto' | 'perigo'

const VARIANTES: Record<VarianteDoBotao, string> = {
  cheio:
    'border-transparent bg-botao px-5 text-texto-botao not-disabled:hover:bg-preco not-disabled:hover:text-(--texto-preco)',
  /** Só da gestão: criar algo novo. */
  sol: 'border-transparent bg-sol px-5 text-texto hover:bg-[#ffc21a]',
  contorno:
    'border-contorno px-5 text-texto hover:bg-[color-mix(in_srgb,var(--preco)_12%,transparent)]',
  texto: 'border-transparent px-1 text-preco underline underline-offset-4 hover:no-underline',
  perigo: 'border-erro px-5 text-erro hover:bg-erro-claro',
}

/** Para <a> e <Link> com cara de botão. Ação usa <Botao>. */
export function estiloDoBotao(variante: VarianteDoBotao = 'cheio') {
  return classes(
    'inline-flex min-h-[46px] items-center justify-center gap-[9px] rounded-full border-[1.5px] py-2 text-center font-bold',
    'transition-transform duration-150 active:scale-96',
    'disabled:scale-100 disabled:border-transparent disabled:bg-linha disabled:text-suave',
    VARIANTES[variante],
  )
}

/** Link no meio do texto: 44 de altura para o toque, sem afastar as linhas. */
export const linkNoTexto =
  '-my-[9px] inline-flex min-h-11 items-center text-preco underline underline-offset-4'

/** Marcado com aria-pressed. */
export const estiloDoChip = classes(
  'inline-flex min-h-11 flex-none items-center rounded-full border border-contorno bg-papel px-[17px] py-1.5 font-semibold text-texto',
  'transition-transform duration-150 active:scale-96 not-aria-pressed:hover:bg-faixa',
  'aria-pressed:border-botao aria-pressed:bg-botao aria-pressed:font-bold aria-pressed:text-texto-botao',
)

/** Fileira de chips que rola para o lado e encosta nas bordas da tela. */
export const fileiraDeChips = 'sem-barra-de-rolagem -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5'

export const estiloDoCampo = classes(
  'min-h-[50px] w-full rounded-loja border-[1.5px] border-contorno bg-papel px-3.5 py-[11px] font-normal text-texto',
  'aria-invalid:border-erro',
)

/** Caixa: papel, sem borda, e 18 entre as partes. */
export const caixa =
  'grid content-start gap-[18px] rounded-[24px] bg-papel p-[clamp(18px,3cqi,28px)]'

/** Uma coluna no celular, duas ou mais quando cabem. */
export const duas =
  'mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,330px),1fr))] items-start gap-[clamp(24px,4cqi,48px)]'

export const gradeDeProdutos =
  'grid grid-cols-[repeat(auto-fill,minmax(min(calc(50%-7px),235px),1fr))] gap-[clamp(14px,2cqi,24px)]'

/** Revista: duas colunas, com os cartões pares mais para baixo. */
export const gradeDesencontrada =
  'grid grid-cols-2 gap-[clamp(18px,3.5cqi,44px)] *:even:mt-[clamp(24px,5cqi,70px)]'
