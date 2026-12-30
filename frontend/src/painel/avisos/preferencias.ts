import { apagar, gravar, ler } from '../../loja/comum/armazenamento'

const DESLIGADO = 'desligado'

/** Do aparelho, e não do horto. Ligada até a pessoa desligar. */
function preferencia(chave: string) {
  return {
    ligada: () => ler('local', chave) !== DESLIGADO,
    mudar: (ligada: boolean) => {
      if (ligada) apagar('local', chave)
      else gravar('local', chave, DESLIGADO)
    },
  }
}

export const somDoAviso = preferencia('som-do-aviso:v1')
export const avisoDoComputador = preferencia('aviso-do-computador:v1')
