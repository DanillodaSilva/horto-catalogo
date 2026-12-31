import type { DefinicaoDoEstilo } from '../../comum/contrato'
import './noite.css'
import { Abertura } from './Abertura'
import { EnfeiteDoRodape } from './EnfeiteDoRodape'
import { Pagina } from './Pagina'
import { vooDosVagalumes } from './Voo'

export default {
  Pagina,
  abertura: { Desenho: Abertura, duracaoMs: 1900 },
  voo: vooDosVagalumes,
  petalas: {
    cores: ['#ff9cc0/#ff2f78', '#f4ffc9/#c6f03e', '#ffd0a0/#ff7a2f'],
    forma: 'brilho',
    fundo: false,
  },
  enfeiteDoRodape: EnfeiteDoRodape,
  navegacao: [
    { rotulo: 'Lanterna', alvo: 'lanterna' },
    { rotulo: 'Flores', alvo: 'flores' },
    { rotulo: 'A loja', alvo: 'sobre' },
    { rotulo: 'Assinatura', alvo: 'assinatura' },
  ],
  textos: {
    cenaTitulo: 'A noite floresceu',
    cenaApoio: 'Falta só enviar a mensagem no WhatsApp. A loja confirma o pedido por lá.',
    clubeTitulo: 'Toda semana, uma noite acesa',
    clubeApoio: 'Flores novas para a sua sexta, no ritmo que você escolher.',
  },
} satisfies DefinicaoDoEstilo
