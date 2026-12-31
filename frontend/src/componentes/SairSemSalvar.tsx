import { useEffect } from 'react'
import { type Location, useBlocker } from 'react-router'
import { Confirmacao } from './Confirmacao'
import type { SEM_PERGUNTAR } from './semPerguntar'

function podeSair({ pathname, state }: Location) {
  // Sessão vencida, loja suspensa e senha provisória tiram a pessoa da tela de qualquer jeito.
  if (pathname === '/entrar' || pathname === '/trocar-senha') return true
  return (state as Partial<typeof SEM_PERGUNTAR> | null)?.semPerguntar === true
}

/**
 * Segura a saída da tela enquanto `mudou`. Precisa de createBrowserRouter: useBlocker não
 * funciona com <BrowserRouter>.
 */
export function SairSemSalvar({
  mudou,
  titulo = 'Sair sem salvar?',
  texto = 'O que você mudou será perdido.',
  acao = 'Sair sem salvar',
  perigo = true,
}: {
  mudou: boolean
  titulo?: string
  texto?: string
  acao?: string
  perigo?: boolean
}) {
  const saida = useBlocker(
    ({ currentLocation, nextLocation }) =>
      mudou && currentLocation.pathname !== nextLocation.pathname && !podeSair(nextLocation),
  )

  // Fechar a aba ou recarregar: a pergunta é a do próprio navegador.
  useEffect(() => {
    if (!mudou) return
    const segurar = (evento: BeforeUnloadEvent) => evento.preventDefault()
    window.addEventListener('beforeunload', segurar)
    return () => window.removeEventListener('beforeunload', segurar)
  }, [mudou])

  return (
    <Confirmacao
      aberta={saida.state === 'blocked'}
      titulo={titulo}
      texto={texto}
      acao={acao}
      perigo={perigo}
      aoConfirmar={() => saida.proceed?.()}
      aoVoltar={() => saida.reset?.()}
    />
  )
}
