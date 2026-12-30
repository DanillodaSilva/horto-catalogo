import { formatarDias } from '../../util/datas'
import { formatarWhatsapp, linkDoWhatsapp } from '../../util/whatsapp'
import { aparelhoPedeCalma, pararAnimacoes, useMovimento } from '../vivo/modoLeve'
import { LinkDaLoja } from './LinkDaLoja'
import { useLoja } from './useLoja'

export function Rodape() {
  const { loja, previa } = useLoja()
  const movimento = useMovimento()
  const { nome, cidade, whatsapp, diasSemana } = loja
  const parado = movimento === 'parado' && !previa
  const numero = formatarWhatsapp(whatsapp)
  return (
    <footer className="rodape">
      <strong className="rodape-nome" data-longo={[...nome].length > 20 || undefined}>
        {nome}
      </strong>
      {cidade && <p>{cidade}</p>}
      <p>
        WhatsApp:{' '}
        {previa ? (
          numero
        ) : (
          <a href={linkDoWhatsapp(whatsapp)} target="_blank" rel="noopener noreferrer">
            {numero}
          </a>
        )}
      </p>
      <p>Atendimento: {formatarDias(diasSemana)}</p>
      <LinkDaLoja para="/privacidade" className="rodape-link">
        Privacidade
      </LinkDaLoja>
      {!aparelhoPedeCalma() && (
        <button type="button" aria-pressed={parado} onClick={() => pararAnimacoes(!parado)}>
          {parado ? 'Ligar animações' : 'Parar animações'}
        </button>
      )}
    </footer>
  )
}
