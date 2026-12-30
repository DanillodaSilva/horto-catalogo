import type { DefinicaoDoEstilo } from '../../comum/contrato'
import './traco.css'
import { Abertura } from './Abertura'
import { EnfeiteDoRodape } from './EnfeiteDoRodape'
import { Pagina } from './Pagina'
import { vooDoFio } from './Voo'

export default {
  Pagina,
  abertura: { Desenho: Abertura, duracaoMs: 2000 },
  voo: vooDoFio,
  petalas: {
    cores: ['#ffb18f/#e2502c', '#ffd9b8/#f08a4b', '#cfe6ea/#8dbfc8'],
    forma: 'petala',
    fundo: false,
  },
  enfeiteDoRodape: EnfeiteDoRodape,
  navegacao: [
    { rotulo: 'Na fila', alvo: 'fila' },
    { rotulo: 'Todas', alvo: 'flores' },
    { rotulo: 'O ateliê', alvo: 'sobre' },
    { rotulo: 'Assinatura', alvo: 'assinatura' },
  ],
  textos: {
    cenaTitulo: 'Feito em poucos traços',
    cenaApoio: 'Falta só enviar a mensagem no WhatsApp. A loja confirma o pedido por lá.',
    clubeTitulo: 'Uma haste nova na sua mesa',
    clubeApoio:
      'Escolha o ritmo. A flor muda a cada entrega, o vidro continua o mesmo.',
  },
} satisfies DefinicaoDoEstilo
