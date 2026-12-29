import { type QueryClient, useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { buscarHorto, listarHortos } from '../api/admin'
import { chaves } from '../api/chaves'
import type { HortoDetalhe, HortoResumo, HortosAdmin } from '../api/tipos'

export const consultaDosHortos = { queryKey: chaves.hortos, queryFn: listarHortos }

export const consultaDoHorto = (id: number) => ({
  queryKey: chaves.horto(id),
  queryFn: () => buscarHorto(id),
})

/** `parado`: com a senha provisória na tela, nada pode buscar sozinho e derrubar a tela por 401. */
export function useHorto(id: number, parado = false) {
  return useQuery({
    ...consultaDoHorto(id),
    enabled: Number.isSafeInteger(id) && id > 0,
    staleTime: parado ? Infinity : 0,
  })
}

/** Depois de salvar: acerta o horto já carregado e deixa a lista para buscar de novo. */
export function mudarHorto(cliente: QueryClient, id: number, mudanca: Partial<HortoDetalhe>) {
  cliente.setQueryData<HortoDetalhe>(chaves.horto(id), (antes) => antes && { ...antes, ...mudanca })
  void cliente.invalidateQueries({ queryKey: chaves.hortos })
}

/** Troca um cartão e acerta os números de cima. */
export function comHorto(dados: HortosAdmin | undefined, horto: HortoResumo) {
  if (!dados) return dados
  const hortos = dados.hortos.map((um) => (um.id === horto.id ? horto : um))
  const noAr = hortos.filter(({ status }) => status === 'ATIVA').length
  return {
    hortos,
    resumo: { ...dados.resumo, noAr, pausados: hortos.length - noAr },
  }
}

/** O número da rota. NaN quando não é um id. */
export function useIdDaRota() {
  const { id = '' } = useParams()
  return /^[1-9]\d{0,14}$/.test(id) ? Number(id) : NaN
}
