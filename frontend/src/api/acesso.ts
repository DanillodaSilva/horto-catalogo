import { chamar, ErroApi } from './cliente'
import type { Eu } from './tipos'

/** `null` quando ninguém entrou. Também traz o cookie de CSRF: chamar ao abrir a parte. */
export async function buscarEu(): Promise<Eu | null> {
  try {
    return await chamar<Eu>('GET', '/api/acesso/eu')
  } catch (erro) {
    if (erro instanceof ErroApi && erro.status === 401) return null
    throw erro
  }
}

export function entrar(email: string, senha: string) {
  return chamar<Eu>('POST', '/api/acesso/entrar', { email, senha })
}

export function sair() {
  return chamar<undefined>('POST', '/api/acesso/sair')
}

export function trocarSenha(senhaAtual: string, senhaNova: string) {
  return chamar<Eu>('PUT', '/api/acesso/senha', { senhaAtual, senhaNova })
}
