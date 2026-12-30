import type { PedidoNovo } from '../../api/tipos'
import { diaDoInstante, diaEMes, formatarData } from '../../util/datas'
import { contar } from '../../util/texto'

const UM_DIA_MS = 24 * 60 * 60_000

/** "1 pedido novo", "3 pedidos novos". */
export function pedidosNovos(quantos: number) {
  return contar(quantos, 'pedido novo', 'pedidos novos')
}

/** "99+" acima de 99. */
export function numeroCurto(quantos: number) {
  return quantos > 99 ? '99+' : String(quantos)
}

/** "Entrega amanhã de manhã", "Retirada dia 31/12 à tarde". `agora` em milissegundos. */
export function quandoEntregar(
  { modalidade, data, periodo }: Pick<PedidoNovo, 'modalidade' | 'data' | 'periodo'>,
  agora: number,
) {
  const hoje = diaDoInstante(new Date(agora).toISOString())
  const amanha = new Date(Date.parse(`${hoje}T00:00:00Z`) + UM_DIA_MS).toISOString().slice(0, 10)
  let dia = `dia\u00a0${data.slice(0, 4) === hoje.slice(0, 4) ? diaEMes(data) : formatarData(data)}`
  if (data === hoje) dia = 'hoje'
  if (data === amanha) dia = 'amanhã'
  return [
    modalidade === 'ENTREGA' ? 'Entrega' : 'Retirada',
    dia,
    periodo && (periodo === 'MANHA' ? 'de manhã' : 'à tarde'),
  ]
    .filter(Boolean)
    .join(' ')
}

/** Sempre para baixo. Relógio do aparelho atrasado: "agora mesmo". */
export function haQuantoTempo(criadoEm: string, agora: number) {
  const minutos = Math.floor((agora - Date.parse(criadoEm)) / 60_000)
  if (minutos < 1) return 'agora mesmo'
  if (minutos < 60) return `há ${contar(minutos, 'minuto', 'minutos')}`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `há ${contar(horas, 'hora', 'horas')}`
  const dias = Math.floor(horas / 24)
  return dias > 7 ? `em ${diaEMes(diaDoInstante(criadoEm))}` : `há ${contar(dias, 'dia', 'dias')}`
}
