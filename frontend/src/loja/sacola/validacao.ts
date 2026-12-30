import type { LojaPublica } from '../../api/tipos'
import { telefoneCompleto } from '../../util/telefone'
import type { Envio } from '../lista'
import { erroDaData, modalidadesDaLoja } from '../pedido'
import type { DadosDaCompra } from './estado'

export type CampoDaCompra = keyof DadosDaCompra | 'data' | 'periodo' | 'modalidade'
export type ErrosDaCompra = Partial<Record<CampoDaCompra, string>>

/** De cima para baixo: o foco vai para o primeiro com erro. */
export const ORDEM_DOS_CAMPOS: readonly CampoDaCompra[] = [
  'nome',
  'telefone',
  'nomeRecebe',
  'telefoneRecebe',
  'modalidade',
  'rua',
  'numero',
  'complemento',
  'bairro',
  'cidade',
  'referencia',
  'data',
  'periodo',
  'cartao',
]

export const LIMITES: Partial<Record<keyof DadosDaCompra, number>> = {
  nome: 80,
  nomeRecebe: 80,
  rua: 120,
  numero: 20,
  bairro: 80,
  cidade: 80,
  complemento: 60,
  referencia: 120,
  cartao: 160,
}

const COM_DDD = 'Escreva o número com DDD.'

export function validar(dados: DadosDaCompra, envio: Envio, loja: LojaPublica): ErrosDaCompra {
  const erros: ErrosDaCompra = {}
  const exigir = (campo: CampoDaCompra, certo: boolean, texto: string) => {
    if (!certo) erros[campo] = texto
  }
  const letras = (campo: 'nome' | 'nomeRecebe') => [...dados[campo].trim()].length

  exigir('nome', letras('nome') >= 2, letras('nome') ? 'Escreva o nome completo.' : 'Escreva seu nome.')
  exigir('telefone', telefoneCompleto(dados.telefone), COM_DDD)
  if (dados.outraPessoa) {
    const falta = letras('nomeRecebe') ? 'Escreva o nome completo.' : 'Escreva o nome de quem recebe.'
    exigir('nomeRecebe', letras('nomeRecebe') >= 2, falta)
    exigir('telefoneRecebe', telefoneCompleto(dados.telefoneRecebe), COM_DDD)
  }
  if (envio.modalidade === 'ENTREGA') {
    exigir('rua', dados.rua.trim() !== '', 'Escreva a rua.')
    exigir('numero', dados.numero.trim() !== '', 'Escreva o número.')
    exigir('bairro', dados.bairro.trim() !== '', 'Escreva o bairro.')
    exigir('cidade', dados.cidade.trim() !== '', 'Escreva a cidade.')
  }
  const oferece = modalidadesDaLoja(loja).some(({ valor }) => valor === envio.modalidade)
  exigir('modalidade', oferece, 'A loja mudou as opções de entrega. Confira a sua escolha.')
  const data = erroDaData(envio.data, loja.datas)
  if (data) erros.data = data
  exigir('periodo', envio.periodo !== '', 'Escolha manhã ou tarde.')
  return erros
}
