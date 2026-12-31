import './mata.css'
import type { DefinicaoDoEstilo } from '../../comum/contrato'
import { EnfeiteDoRodape } from './EnfeiteDoRodape'
import { Pagina } from './Pagina'

export default {
  Pagina,
  // As folhas entram pelas bordas da própria página, que já nasce pronta para usar.
  abertura: null,
  petalas: {
    cores: ['#cfe89a/#5f9a3f', '#8fc77a/#2c6b3a', '#e9f56b/#8fae33'],
    forma: 'folha',
    fundo: false,
  },
  enfeiteDoRodape: EnfeiteDoRodape,
  navegacao: [
    { rotulo: 'Achar pela luz', alvo: 'luz' },
    { rotulo: 'Plantas', alvo: 'flores' },
    { rotulo: 'O horto', alvo: 'sobre' },
    { rotulo: 'Assinatura', alvo: 'assinatura' },
  ],
  textos: {
    cenaTitulo: 'Sua planta vai para casa',
    cenaApoio: 'Falta só enviar a mensagem no WhatsApp. A loja confirma o pedido por lá.',
    clubeTitulo: 'Uma planta nova sem sair de casa',
    clubeApoio: 'Diga o ritmo e a gente escolhe a próxima pela luz da sua casa.',
  },
} satisfies DefinicaoDoEstilo
