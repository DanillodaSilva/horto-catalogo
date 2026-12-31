import type { ClubePublico, LojaPublica, ProdutoPublico } from '../api/tipos'
import { ESTILOS } from '../tema/estilos'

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
    ocasioes: [],
    luz: [],
    cor: null,
    ...mudancas,
  }
}

export const PEONIAS = produtoDeTeste(12, { nome: 'Peônias com eucalipto', precoCentavos: 21900 })
export const VASO = produtoDeTeste(31, {
  nome: 'Vaso de barro',
  categoria: 'VASOS',
  precoCentavos: 3990,
})

/** Média, toda semana: 107,10 por entrega e 428,40 por mês. */
export const CLUBE: ClubePublico = {
  tamanhos: [
    { tamanho: 'P', nome: 'Pequena', apoio: 'Para a mesa', precoCentavos: 7900 },
    { tamanho: 'M', nome: 'Média', apoio: null, precoCentavos: 11900 },
  ],
  descontoSemanal: 10,
  descontoQuinzenal: 5,
}

/** 12/01/2027 é uma terça. */
export function lojaDeTeste(mudancas: Partial<LojaPublica> = {}): LojaPublica {
  return {
    nome: 'Flor de Exemplo',
    cidade: 'Centro',
    whatsapp: '5500900000001',
    endereco: 'https://flordeexemplo.exemplo.com',
    visual: {
      modelo: 'PETALA',
      cores: ESTILOS.PETALA.cores,
      letra: ESTILOS.PETALA.letra,
      cantos: ESTILOS.PETALA.cantos,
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
    clube: null,
    ...mudancas,
  }
}
