import type { LojaPublica } from '../../api/tipos'
import { escolhaAtual } from '../estilos/cores/paleta'
import { paraMural } from './secoes'

/** 66vw no celular: numa tela muito densa, 100vw faria baixar a de 1200 sem ganho visível. */
export const LARGURA_DA_CAPA = '(max-width: 600px) 66vw, 100vw'
export const LARGURA_NA_PETALA = '(max-width: 760px) 66vw, 58vw'
export const LARGURA_NO_DISCO = '(max-width: 860px) 60vw, 677px'
export const LARGURA_NO_MURAL = '(max-width: 860px) 60vw, 50vw'

/**
 * A maior foto da primeira tela, para começar a descer antes do código do estilo. Tem de ser igual
 * à que o estilo mostra, com o mesmo `sizes`: diferente, descem duas. O teste confere os seis.
 */
export function primeiraFoto({ visual, produtos }: Pick<LojaPublica, 'visual' | 'produtos'>) {
  const { capaId, cores } = visual
  switch (visual.modelo) {
    case 'PETALA':
      return { id: capaId, sizes: LARGURA_NA_PETALA }
    case 'CORES': {
      const { produto } = escolhaAtual(produtos, null, cores.abertura)
      return { id: produto ? produto.fotoId : capaId, sizes: LARGURA_NO_DISCO }
    }
    case 'NOITE': {
      const foto = paraMural(produtos)[0]?.fotoId
      return foto ? { id: foto, sizes: LARGURA_NO_MURAL } : { id: capaId, sizes: LARGURA_DA_CAPA }
    }
    case 'RODA':
      // Oito fotos pequenas, ou uma que só o estilo sabe qual é.
      return { id: null, sizes: '' }
    default:
      return { id: capaId, sizes: LARGURA_DA_CAPA }
  }
}
