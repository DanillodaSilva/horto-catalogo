import './cores.css'
import type { DefinicaoDoEstilo } from '../../comum/contrato'
import { Abertura } from './Abertura'
import { Pagina } from './Pagina'

export default {
  Pagina,
  abertura: { Desenho: Abertura, duracaoMs: 1750 },
  petalas: {
    // As cinco cores do estilo: a chuva combina com qualquer uma que a pessoa tocar.
    cores: ['#ffe27a/#f5a300', '#ff7a70/#a30b22', '#a9b6ff/#3547c9', '#ffffff/#e8dfc4', '#ffd9e2/#ef6f93'],
    forma: 'petala',
    fundo: true,
  },
  navegacao: [
    { rotulo: 'Pela cor', alvo: 'inicio' },
    { rotulo: 'Flores', alvo: 'flores' },
    { rotulo: 'A floricultura', alvo: 'sobre' },
    { rotulo: 'Assinatura', alvo: 'assinatura' },
  ],
  textos: {
    cenaTitulo: 'Lá vem cor!',
    cenaApoio: 'Falta só enviar a mensagem no WhatsApp. A loja confirma o pedido por lá.',
    clubeTitulo: 'Sua casa sempre com cor',
    clubeApoio:
      'Escolha o ritmo. A cada entrega, um buquê diferente com o que estiver mais bonito.',
  },
} satisfies DefinicaoDoEstilo
