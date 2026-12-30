import { EM_PE } from './Folhas'
import direitaEmPe from './folha-direita-em-pe.webp'
import direita from './folha-direita.webp'

/** A mesma samambaia da primeira tela: não baixa nada novo. */
export function EnfeiteDoRodape() {
  return (
    <picture>
      <source media={EM_PE} srcSet={direitaEmPe} />
      <img src={direita} alt="" width={900} height={1016} loading="lazy" decoding="async" />
    </picture>
  )
}
