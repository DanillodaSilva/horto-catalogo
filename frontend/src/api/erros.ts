import { ErroApi, ErroSemInternet } from './cliente'
import { ErroFoto } from './foto'

const SEM_DETALHE = new Set(['ERRO_INTERNO', 'SERVIDOR_OCUPADO', 'REQUISICAO_INVALIDA'])

/** Texto para o aviso acima do botão (docs/design.md, 3). */
export function mensagemDoErro(
  erro: unknown,
  padrao = 'Não deu para salvar. Tente de novo.',
  semInternet = 'Sem internet. O que você escreveu continua aqui.',
): string {
  if (erro instanceof ErroSemInternet) return semInternet
  if (erro instanceof ErroFoto) return erro.message
  if (erro instanceof ErroApi && !SEM_DETALHE.has(erro.codigo)) return erro.message
  return padrao
}

/** Mensagens por campo de um 400. Vazio nos outros erros. */
export function camposDoErro(erro: unknown): Record<string, string> {
  return erro instanceof ErroApi ? erro.campos : {}
}
