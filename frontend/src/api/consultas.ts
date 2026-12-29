import { QueryClient } from '@tanstack/react-query'
import { ErroApi, ErroSemInternet } from './cliente'

function repetir(falhas: number, erro: Error) {
  if (falhas >= 1) return false
  return erro instanceof ErroSemInternet || (erro instanceof ErroApi && erro.status >= 500)
}

/** Uma por parte. Só leitura se repete, uma vez, em falha de rede ou 5xx. */
export function criarClienteDeConsultas() {
  return new QueryClient({
    defaultOptions: {
      // "always": sem internet, a tela mostra o erro na hora. No padrão, o TanStack deixaria a
      // consulta em espera, e um envio parado sairia sozinho quando a conexão voltasse.
      queries: { networkMode: 'always', refetchOnReconnect: true, retry: repetir },
      mutations: { networkMode: 'always', retry: false },
    },
  })
}
