import { type QueryClient, skipToken, useQuery } from '@tanstack/react-query'

const SENHA = ['senha-provisoria']
const chave = (id: number) => [...SENHA, id]

/**
 * A senha do horto recém-criado passa de uma tela para a outra só pela memória. Nunca pelo `state`
 * da rota, pelo endereço ou pelo armazenamento do navegador, que ficam gravados.
 */
export function guardarSenha(cliente: QueryClient, id: number, senha: string) {
  cliente.setQueryData(chave(id), senha)
}

/** Vazia depois de recarregar a página ou de sair da tela. */
export function useSenhaGuardada(id: number) {
  return useQuery<string>({ queryKey: chave(id), queryFn: skipToken, staleTime: Infinity }).data
}

/** A cada troca de tela: só a tela "criado" do próprio horto continua com a senha. */
export function esquecerSenhas(cliente: QueryClient, rota: string) {
  cliente.removeQueries({
    queryKey: SENHA,
    predicate: ({ queryKey }) => rota !== `/hortos/${String(queryKey[1])}/criado`,
  })
}
