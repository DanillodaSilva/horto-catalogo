import type { Modelo } from '../api/tipos'

/** `desenho`: atributo d de um path preenchido, em viewBox="0 0 62 62". */
export const MODELOS: readonly { id: Modelo; nome: string; desenho: string }[] = [
  {
    id: 'CAPA',
    nome: 'Foto de capa',
    desenho: 'M0 0h62v30H0zM0 36h29v26H0zM33 36h29v26H33z',
  },
  {
    id: 'VITRINE',
    nome: 'Produtos primeiro',
    desenho:
      'M0 0h62v8H0zM0 14h18v21H0zM22 14h18v21H22zM44 14h18v21H44zM0 41h18v21H0zM22 41h18v21H22zM44 41h18v21H44z',
  },
  {
    id: 'REVISTA',
    nome: 'Revista',
    desenho:
      'M0 14a14 14 0 0 1 28 0v26H0zM34 8h28v6H34zM34 20h20v4H34zM34 28h24v4H34zM0 46h28v16H0zM34 50h28v12H34z',
  },
]
