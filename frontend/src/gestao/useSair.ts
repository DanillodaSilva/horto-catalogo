import { useMutation, useQueryClient } from '@tanstack/react-query'
import { sair } from '../api/acesso'
import { avisar } from '../componentes/avisar'
import { trocarSessao } from './sessao'

export function useSair() {
  const cliente = useQueryClient()
  const { isPending, mutate } = useMutation({
    mutationFn: sair,
    onSuccess: () => trocarSessao(cliente, null),
    // Sem resposta, a sessão continua aberta no servidor: dizer que saiu seria mentira.
    onError: () => avisar('Não deu para sair. Tente de novo.'),
  })
  return {
    saindo: isPending,
    sair: () => {
      if (!isPending) mutate()
    },
  }
}
