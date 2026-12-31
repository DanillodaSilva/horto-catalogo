import type { LojaPublica, ProdutoPublico } from '../api/tipos'
import { TEMA_PADRAO } from '../tema/combinacoes'

export function produtoDeTeste(id: number, mudancas: Partial<ProdutoPublico> = {}): ProdutoPublico {
  return {
    id,
    nome: `Produto ${id}`,
    categoria: 'BUQUES',
    precoCentavos: 1000,
    descricao: null,
    tamanho: null,
    cuidados: null,
    fotoId: null,
    emFalta: false,
    ...mudancas,
  }
}

export const PEONIAS = produtoDeTeste(12, { nome: 'Peônias com eucalipto', precoCentavos: 21900 })
export const VASO = produtoDeTeste(31, {
  nome: 'Vaso de barro',
  categoria: 'VASOS',
  precoCentavos: 3990,
})

/** 12/01/2027 é uma terça. */
export function lojaDeTeste(mudancas: Partial<LojaPublica> = {}): LojaPublica {
  return {
    nome: 'Flor de Exemplo',
    cidade: 'Centro',
    whatsapp: '5500900000001',
    endereco: 'https://flordeexemplo.exemplo.com',
    visual: {
      ...TEMA_PADRAO,
      modelo: 'CAPA',
      capaId: null,
      logoId: null,
      frase: 'Flores para alegrar o dia',
      apoio: null,
      sobre: null,
    },
    fazRetirada: true,
    fazEntrega: true,
    datas: {
      primeiras: ['2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16'],
      primeira: '2027-01-12',
      ultima: '2027-03-12',
      diasSemana: ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'],
    },
    produtos: [PEONIAS, VASO],
    ...mudancas,
  }
}
