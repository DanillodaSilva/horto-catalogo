import type { Periodo } from './tipos'

export const chaves = {
  eu: ['eu'], loja: ['loja'], produtos: ['painel', 'produtos'],
  pedidos: (p: Periodo) => ['painel', 'pedidos', p], pedidosTodos: ['painel', 'pedidos'],
  agenda: ['painel', 'pedidos', 'agenda'], pedidosComAssinatura: ['painel', 'pedidos', 'assinatura'],
  pedidosDoDia: (dia: string, ate?: string) => ['painel', 'pedidos', 'dia', dia, ate ?? dia],
  clube: ['painel', 'clube'],
  atendimento: ['painel', 'atendimento'], link: ['painel', 'link'],
  hortos: ['admin', 'hortos'], horto: (id: number) => ['admin', 'horto', id],
} as const
