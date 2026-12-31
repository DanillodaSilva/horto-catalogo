import { EM_PE, FOLHAS } from './arquivosDasFolhas'

const [, DIREITA] = FOLHAS

/** A mesma samambaia da primeira tela: não baixa nada novo. */
export function EnfeiteDoRodape() {
  return (
    <picture>
      <source media={EM_PE} srcSet={DIREITA.emPe} />
      <img src={DIREITA.deitada} alt="" width={900} height={1016} loading="lazy" decoding="async" />
    </picture>
  )
}
