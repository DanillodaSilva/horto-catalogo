import type { DefinicaoDoEstilo } from '../../comum/contrato'
import './roda.css'
import { Abertura } from './Abertura'
import { EnfeiteDoRodape } from './EnfeiteDoRodape'
import { Pagina } from './Pagina'
import { vooQueQuica } from './Voo'

export default {
  Pagina,
  abertura: { Desenho: Abertura, duracaoMs: 2000 },
  voo: vooQueQuica,
  petalas: {
    cores: ['#ff8fbe/#d3165f', '#ffd400/#ff9d00', '#ff9a6b/#ff4a1c', '#ffffff/#ffc3da'],
    forma: 'petala',
    fundo: false,
  },
  enfeiteDoRodape: EnfeiteDoRodape,
  navegacao: [
    { rotulo: 'Girar', alvo: 'girar' },
    { rotulo: 'Flores', alvo: 'flores' },
    { rotulo: 'A loja', alvo: 'sobre' },
    { rotulo: 'Assinatura', alvo: 'assinatura' },
  ],
  textos: {
    cenaTitulo: 'Embrulhado e dançando',
    cenaApoio: 'Falta só enviar a mensagem no WhatsApp. A loja confirma o pedido por lá.',
    clubeTitulo: 'Surpresa com hora marcada',
    clubeApoio: 'A gente gira a flor por você. O que sair, chega na sua porta.',
  },
} satisfies DefinicaoDoEstilo
