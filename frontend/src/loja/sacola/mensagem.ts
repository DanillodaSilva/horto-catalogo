import type { PedidoClube, PedidoCriado, RitmoDoClube } from '../../api/tipos'
import { contar } from '../../util/texto'
import { formatarData } from '../../util/datas'
import { precoNaMensagem } from '../../util/preco'
import { RITMOS } from '../clube/calculo'
import type { DadosDaCompra } from './estado'

export { linkDoWhatsapp } from '../../util/whatsapp'

/** Sem `numero`, é o que a pessoa confere antes de enviar. */
export type PedidoDaMensagem = Omit<PedidoCriado, 'numero'> & { numero: number | null }

const LIMITE = 6000

/** Caractere de controle sai, e meio emoji também: ele faria encodeURIComponent falhar. */
function limpar(texto: string) {
  return texto.replace(/[\p{Cc}\p{Zl}\p{Zp}\p{Surrogate}]+/gu, ' ').trim()
}

function limparCartao(texto: string) {
  return texto
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(limpar)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function juntarPartes(...partes: string[]) {
  return partes.map(limpar).filter(Boolean).join(', ')
}

const NOME_DO_RITMO: Record<RitmoDoClube, string> = {
  SEMANAL: 'toda semana',
  QUINZENAL: 'a cada 15 dias',
  MENSAL: 'todo mês',
}

/** "Assinatura Média, toda semana (4 entregas por mês)" */
export function descreverClube({ nome, ritmo }: Pick<PedidoClube, 'nome' | 'ritmo'>) {
  const entregas = RITMOS.find(({ valor }) => valor === ritmo)?.entregas ?? 1
  return `Assinatura ${limpar(nome)}, ${NOME_DO_RITMO[ritmo]} (${contar(entregas, 'entrega', 'entregas')} por mês)`
}

/** Texto que a pessoa envia pelo WhatsApp. Nomes e valores são os que o servidor gravou. */
export function montar(nomeDaLoja: string, pedido: PedidoDaMensagem, dados: DadosDaCompra) {
  const { numero, itens, clube, totalCentavos, dataDesejada, periodo } = pedido
  const entrega = pedido.modalidade === 'ENTREGA'
  const linhas = itens.map(
    ({ quantidade, nome, subtotalCentavos }) =>
      `${quantidade}x ${limpar(nome)} - ${precoNaMensagem(subtotalCentavos)}`,
  )
  const referencia = limpar(dados.referencia)
  const fim = [
    `Comprador: ${juntarPartes(dados.nome, dados.telefone)}`,
    `Quem recebe: ${dados.outraPessoa ? juntarPartes(dados.nomeRecebe, dados.telefoneRecebe) : 'a mesma pessoa'}`,
    entrega
      ? `Entregar em: ${juntarPartes(dados.rua, dados.numero, dados.complemento, dados.bairro, dados.cidade)}`
      : 'Vou retirar na loja',
  ]
  if (entrega && referencia) fim.push(`Referência: ${referencia}`)
  fim.push(`Dia: ${formatarData(dataDesejada)}, ${periodo === 'MANHA' ? 'manhã' : 'tarde'}`)

  const texto = (quantos: number, cartao: string) => {
    const sobra = linhas.length - quantos
    return [
      `Pedido${numero === null ? '' : ` ${numero}`} - ${limpar(nomeDaLoja)}`,
      'Olá! Quero fazer este pedido:',
      '',
      ...linhas.slice(0, quantos),
      ...(sobra > 0 ? [`e mais ${contar(sobra, 'item', 'itens')}`] : []),
      ...(clube ? [`${descreverClube(clube)} - ${precoNaMensagem(clube.centavos)} por mês`] : []),
      `Total: ${precoNaMensagem(totalCentavos)}${entrega ? ' + entrega' : ''}`,
      '',
      ...fim,
      ...(cartao ? [`Cartão: "${cartao}"`] : []),
    ].join('\n')
  }
  const cabe = (candidato: string) => encodeURIComponent(candidato).length <= LIMITE

  const cartao = limparCartao(dados.cartao)
  let quantos = linhas.length
  while (quantos > 0 && !cabe(texto(quantos, cartao))) quantos--
  if (cabe(texto(quantos, cartao))) return { texto: texto(quantos, cartao), cartaoCortado: false }

  const letras = [...cartao]
  while (letras.length && !cabe(texto(quantos, `${letras.join('')}…`))) letras.pop()
  return { texto: texto(quantos, letras.length ? `${letras.join('')}…` : ''), cartaoCortado: true }
}

export function montarMensagem(
  nomeDaLoja: string,
  pedido: PedidoDaMensagem,
  dados: DadosDaCompra,
): string {
  return montar(nomeDaLoja, pedido, dados).texto
}
