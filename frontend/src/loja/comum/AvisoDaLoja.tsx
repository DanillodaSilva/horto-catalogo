import { lugarDoAviso } from './avisarNaLoja'

/** Uma vez por loja. Quem mostra é avisarNaLoja(). */
export function AvisoDaLoja() {
  return <div ref={lugarDoAviso} className="aviso-da-loja" role="status" popover="manual" />
}
