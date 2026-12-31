import type { Contexto } from '../api/tipos'

const CONTEXTOS: readonly string[] = [
  'LOJA',
  'PAUSADA',
  'PAINEL',
  'ADMIN',
  'NEUTRO',
  'DESCONHECIDO',
] satisfies Contexto[]

function porNome(nome: string | undefined): Contexto {
  if (nome === 'admin') return 'ADMIN'
  if (nome === 'painel') return 'PAINEL'
  return !nome || nome === 'www' || nome === 'localhost' ? 'NEUTRO' : 'LOJA'
}

/** O que o servidor escreveu na página; no Vite, o cookie dev_host; senão, o endereço. */
export function descobrirContexto(): Contexto {
  const escrito = document.querySelector<HTMLMetaElement>('meta[name="app:contexto"]')?.content
  if (escrito && CONTEXTOS.includes(escrito)) return escrito as Contexto

  if (import.meta.env.DEV) {
    const escolha = /(?:^|;\s*)dev_host=([a-z0-9]{3,40})(?:;|$)/.exec(document.cookie)?.[1]
    if (escolha) return porNome(escolha)
  }
  const { hostname } = location
  return /^[\d.]+$/.test(hostname) ? 'NEUTRO' : porNome(hostname.split('.')[0])
}
