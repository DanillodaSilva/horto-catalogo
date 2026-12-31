import { chamar } from './cliente'
import { formularioDaFoto } from './foto'
import type {
  DominioResposta,
  HortoAlteracao,
  HortoCriado,
  HortoDetalhe,
  HortoNovo,
  HortoResumo,
  HortosAdmin,
  StatusLoja,
  VisualAdmin,
  VisualEntrada,
} from './tipos'

const HORTOS = '/api/admin/hortos'

export function listarHortos() {
  return chamar<HortosAdmin>('GET', HORTOS)
}

/** A senha provisória vem só aqui e em gerarSenha. Nunca pôr no `state` da rota. */
export function criarHorto(horto: HortoNovo) {
  return chamar<HortoCriado>('POST', HORTOS, horto)
}

export function buscarHorto(id: number) {
  return chamar<HortoDetalhe>('GET', `${HORTOS}/${id}`)
}

export function alterarHorto(id: number, dados: HortoAlteracao) {
  return chamar<HortoDetalhe>('PUT', `${HORTOS}/${id}`, dados)
}

export function salvarVisual(id: number, visual: VisualEntrada) {
  return chamar<VisualAdmin>('PUT', `${HORTOS}/${id}/visual`, visual)
}

/** A foto já vem reduzida: ver BotaoDeFoto. */
export function enviarFotoDoHorto(id: number, foto: Blob, tipo: 'CAPA' | 'LOGO') {
  const formulario = formularioDaFoto(foto)
  formulario.append('tipo', tipo)
  return chamar<{ id: string }>('POST', `${HORTOS}/${id}/midia`, formulario)
}

export function definirDominio(id: number, dominio: string) {
  return chamar<DominioResposta>('PUT', `${HORTOS}/${id}/dominio`, { dominio })
}

export function verificarDominio(id: number) {
  return chamar<DominioResposta>('POST', `${HORTOS}/${id}/dominio/verificar`)
}

export function removerDominio(id: number) {
  return chamar<DominioResposta>('DELETE', `${HORTOS}/${id}/dominio`)
}

export function gerarSenha(id: number) {
  return chamar<{ senhaProvisoria: string }>('POST', `${HORTOS}/${id}/senha`)
}

export function mudarStatusDoHorto(id: number, status: StatusLoja) {
  return chamar<HortoResumo>('PUT', `${HORTOS}/${id}/status`, { status })
}
