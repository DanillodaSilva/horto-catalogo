import type { DiaSemana } from '../api/tipos'
import { juntar } from './texto'

/** Na ordem da semana usada em todas as telas. */
export const DIAS: readonly { id: DiaSemana; curto: string; nome: string }[] = [
  { id: 'SEG', curto: 'seg', nome: 'segunda' },
  { id: 'TER', curto: 'ter', nome: 'terça' },
  { id: 'QUA', curto: 'qua', nome: 'quarta' },
  { id: 'QUI', curto: 'qui', nome: 'quinta' },
  { id: 'SEX', curto: 'sex', nome: 'sexta' },
  { id: 'SAB', curto: 'sáb', nome: 'sábado' },
  { id: 'DOM', curto: 'dom', nome: 'domingo' },
]

function partesDaData(data: string) {
  const [ano = '', mes = '', dia = ''] = data.split('-')
  return { ano, mes, dia }
}

function dadosDoDia(data: string) {
  const { ano, mes, dia } = partesDaData(data)
  // UTC nas duas pontas: new Date('2027-01-12') lido no Brasil viraria dia 11.
  const domingoZero = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia))).getUTCDay()
  const encontrado = DIAS[(domingoZero + 6) % 7]
  if (!encontrado) throw new Error(`Data inválida: ${data}`)
  return encontrado
}

/** Todas recebem data `yyyy-MM-dd`, sem hora. */
export function diaDaSemana(data: string): DiaSemana {
  return dadosDoDia(data).id
}

/** "12/01/2027" */
export function formatarData(data: string) {
  const { ano, mes, dia } = partesDaData(data)
  return `${dia}/${mes}/${ano}`
}

/** "13/01" */
export function diaEMes(data: string) {
  const { mes, dia } = partesDaData(data)
  return `${dia}/${mes}`
}

/** "qua" */
export function semanaCurta(data: string) {
  return dadosDoDia(data).curto
}

/** "quarta, 13/01/2027" */
export function dataComSemana(data: string) {
  return `${dadosDoDia(data).nome}, ${formatarData(data)}`
}

const semDeslocar = (opcoes: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...opcoes })
const mes = semDeslocar({ month: 'long' })
const extenso = semDeslocar({ weekday: 'long', day: 'numeric', month: 'long' })

/** "dezembro", para "2026-12". */
export function nomeDoMes(anoEMes: string) {
  return mes.format(new Date(`${anoEMes}-01T00:00:00Z`))
}

/** "quinta-feira, 31 de dezembro" */
export function dataPorExtenso(data: string) {
  return extenso.format(new Date(`${data}T00:00:00Z`))
}

const diaEmSaoPaulo = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })

/** O dia de um instante no horário de São Paulo, em yyyy-MM-dd. Sem instante, hoje. */
export function diaDoInstante(iso?: string) {
  return diaEmSaoPaulo.format(iso ? new Date(iso) : new Date())
}

const instante = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Instante ISO em UTC para "12/01/2027, 14:32", no horário de São Paulo. */
export function formatarInstante(iso: string) {
  return instante.format(new Date(iso))
}

/** "todos os dias", "segunda a sábado" ou "segunda, quarta e sexta" */
export function formatarDias(dias: readonly DiaSemana[]) {
  const marcados = DIAS.filter(({ id }) => dias.includes(id))
  if (marcados.length === DIAS.length) return 'todos os dias'
  const primeiro = marcados[0]
  const ultimo = marcados.at(-1)
  if (primeiro && ultimo && marcados.length >= 3) {
    const seguidos = DIAS.indexOf(ultimo) - DIAS.indexOf(primeiro) === marcados.length - 1
    if (seguidos) return `${primeiro.nome} a ${ultimo.nome}`
  }
  return juntar(marcados.map(({ nome }) => nome))
}
