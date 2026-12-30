import '@fontsource/caveat/latin-500.css'
import './petala.css'
import type { DefinicaoDoEstilo } from '../../comum/contrato'
import { Abertura } from './Abertura'
import { EnfeiteDoRodape } from './EnfeiteDoRodape'
import { Pagina } from './Pagina'

export default {
  Pagina,
  abertura: { Desenho: Abertura, duracaoMs: 1950 },
  petalas: {
    cores: ['#ffd3cf/#f08a94', '#ffc2a8/#e8745f', '#ffe6e1/#f3aeb4', '#e85c80/#a8123f'],
    forma: 'petala',
    fundo: true,
  },
  enfeiteDoRodape: EnfeiteDoRodape,
  navegacao: [
    { rotulo: 'Ocasiões', alvo: 'ocasiao' },
    { rotulo: 'Flores', alvo: 'flores' },
    { rotulo: 'Cartão', alvo: 'cartao' },
    { rotulo: 'O ateliê', alvo: 'sobre' },
    { rotulo: 'Assinatura', alvo: 'assinatura' },
  ],
  textos: {
    cenaTitulo: 'Seu buquê está quase lá',
    cenaApoio: 'Falta só enviar a mensagem no WhatsApp. A loja confirma o pedido por lá.',
    clubeTitulo: 'Flores sem precisar lembrar',
    clubeApoio:
      'Escolha o ritmo. A cada entrega, um buquê diferente com o que estiver mais bonito.',
  },
} satisfies DefinicaoDoEstilo
