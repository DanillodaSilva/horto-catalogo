import type { DefinicaoDoEstilo } from './contrato'
import { AberturaNeutra, PaginaNeutra } from './PaginaNeutra'

/** Vale quando o estilo da loja não carrega: a loja nunca fica em branco. */
export const EstiloNeutro: DefinicaoDoEstilo = {
  Pagina: PaginaNeutra,
  abertura: { Desenho: AberturaNeutra, duracaoMs: 1200 },
  petalas: {
    cores: ['#ffd3cf/#f08a94', '#ffc2a8/#e8745f', '#ffe6e1/#f3aeb4', '#e85c80/#a8123f'],
    forma: 'petala',
    fundo: true,
  },
  navegacao: [
    { rotulo: 'Flores', alvo: 'flores' },
    { rotulo: 'Sobre', alvo: 'sobre' },
    { rotulo: 'Assinatura', alvo: 'assinatura' },
  ],
  textos: {
    cenaTitulo: 'Seu pedido está quase lá',
    cenaApoio: 'Falta só enviar a mensagem no WhatsApp. A loja confirma o pedido por lá.',
    clubeTitulo: 'Flores sem precisar lembrar',
    clubeApoio:
      'Escolha o ritmo. A cada entrega, um buquê diferente com o que estiver mais bonito.',
  },
}
