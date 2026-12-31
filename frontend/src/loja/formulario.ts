import type { LojaPublica } from '../api/tipos'
import { envioSemResposta, type Rascunho, rascunhoAgora } from './guardado'
import { dataVale, modalidadesDaLoja } from './pedido'

type Regras = Pick<LojaPublica, 'datas' | 'fazRetirada' | 'fazEntrega'>

export interface Formulario extends Rascunho {
  /** As regras da loja que a pessoa viu ao escolher. */
  regras: Regras
  /** Data que valia e deixou de valer. */
  dataPerdida: string | null
  modalidadeMudou: boolean
}

/** Confere as escolhas com as regras de agora. Escolha que deixou de valer sai, com aviso. */
function conferirEscolhas(escolhas: Rascunho, regras: Regras) {
  const { datas } = regras
  const perdeu = escolhas.data !== '' && !dataVale(escolhas.data, datas)
  const modalidades = modalidadesDaLoja(regras)
  const existe = modalidades.some(({ valor }) => valor === escolhas.modalidade)
  return {
    data: perdeu ? '' : escolhas.data,
    // Data boa, mas fora das 5 primeiras: aparece no campo.
    outraData: perdeu
      ? false
      : escolhas.outraData || (escolhas.data !== '' && !datas.primeiras.includes(escolhas.data)),
    modalidade: existe ? escolhas.modalidade : (modalidades[0]?.valor ?? escolhas.modalidade),
    dataPerdida: perdeu ? escolhas.data : null,
    modalidadeMudou: !existe,
  }
}

/** O que estava escolhido antes de sair da tela, ou no envio que ficou sem resposta. */
export function formularioInicial(loja: LojaPublica): Formulario {
  const envio = envioSemResposta()
  const escolhas: Rascunho = rascunhoAgora() ?? {
    data: envio?.data ?? loja.datas.primeiras[0] ?? '',
    outraData: false,
    modalidade: envio?.modalidade ?? (loja.fazRetirada ? 'RETIRADA' : 'ENTREGA'),
    cartao: '',
  }
  return { ...escolhas, regras: loja, ...conferirEscolhas(escolhas, loja) }
}

export function regrasMudaram(formulario: Formulario, loja: LojaPublica) {
  const { datas, fazRetirada, fazEntrega } = formulario.regras
  return (
    datas !== loja.datas || fazRetirada !== loja.fazRetirada || fazEntrega !== loja.fazEntrega
  )
}

export function comRegrasNovas(formulario: Formulario, loja: LojaPublica): Formulario {
  const conferido = conferirEscolhas(formulario, loja)
  // Data digitada que nunca valeu não "deixou de valer": fica no campo, com o erro dele.
  const nuncaValeu =
    conferido.dataPerdida !== null && !dataVale(formulario.data, formulario.regras.datas)
  return {
    ...formulario,
    ...conferido,
    ...(nuncaValeu ? { data: formulario.data, outraData: true, dataPerdida: null } : null),
    dataPerdida: nuncaValeu ? null : (conferido.dataPerdida ?? formulario.dataPerdida),
    modalidadeMudou: conferido.modalidadeMudou || formulario.modalidadeMudou,
    regras: loja,
  }
}

export function paraRascunho({
  data,
  outraData,
  modalidade,
  cartao,
  regras,
}: Formulario): Rascunho {
  const guardar = data !== '' && dataVale(data, regras.datas)
  return { data: guardar ? data : '', outraData, modalidade, cartao }
}
