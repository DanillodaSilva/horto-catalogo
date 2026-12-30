import type { CodigoErro, ErroResposta } from './tipos'

/** O servidor respondeu com erro. */
export class ErroApi extends Error {
  readonly status: number
  readonly codigo: CodigoErro
  readonly campos: Record<string, string>
  readonly dados: ErroResposta['dados']

  constructor(status: number, resposta: ErroResposta) {
    super(resposta.mensagem)
    this.name = 'ErroApi'
    this.status = status
    this.codigo = resposta.codigo
    this.campos = resposta.campos
    this.dados = resposta.dados
  }
}

/** O pedido não chegou ao servidor ou a resposta não voltou. */
export class ErroSemInternet extends Error {
  /** Passou do tempo limite, em vez de falhar na hora. */
  readonly demorou: boolean

  constructor(demorou = false) {
    super('Sem internet. Confira a conexão.')
    this.name = 'ErroSemInternet'
    this.demorou = demorou
  }
}

interface AoPerderAcesso {
  /** 401: confirmar em /eu e, se terminou mesmo, limpar o cache e ir para /entrar. */
  sessaoTerminou: (mensagem: string) => void
  /** Horto pausado: ir para /entrar mostrando a mensagem. */
  lojaSuspensa: (mensagem: string) => void
  /** Senha provisória: ir para /trocar-senha. */
  trocarSenha: () => void
}

let aoPerderAcesso: Partial<AoPerderAcesso> = {}

/** O painel e o admin chamam uma vez, ao abrir. A loja não usa. */
export function configurarAcesso(acoes: Partial<AoPerderAcesso>) {
  aoPerderAcesso = acoes
}

const LIMITE_MS = 30_000
const LIMITE_FOTO_MS = 120_000

// Resposta sem o nosso JSON: veio do proxy, não do sistema.
const CODIGO_POR_STATUS: Record<number, [CodigoErro, string]> = {
  401: ['NAO_AUTENTICADO', 'Sua sessão terminou. Entre de novo.'],
  404: ['NAO_ENCONTRADO', 'Não encontramos o que você procura.'],
  413: ['CORPO_GRANDE', 'Os dados enviados são grandes demais.'],
  503: ['SERVIDOR_OCUPADO', 'O sistema está ocupado. Tente de novo em instantes.'],
}

function lerErro(status: number, corpo: unknown): ErroApi {
  if (typeof corpo === 'object' && corpo !== null && 'codigo' in corpo && 'mensagem' in corpo) {
    const resposta = corpo as ErroResposta
    return new ErroApi(status, { ...resposta, campos: resposta.campos ?? {} })
  }
  const [codigo, mensagem] = CODIGO_POR_STATUS[status] ?? [
    'ERRO_INTERNO',
    'Algo deu errado. Tente de novo.',
  ]
  return new ErroApi(status, { codigo, mensagem, campos: {} })
}

function tokenCsrf(): string | undefined {
  const valor = /(?:^|;\s*)XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1]
  return valor && decodeURIComponent(valor)
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE'

async function enviar(
  metodo: Metodo,
  caminho: string,
  corpo?: unknown,
  limiteMs = corpo instanceof FormData ? LIMITE_FOTO_MS : LIMITE_MS,
): Promise<unknown> {
  const formulario = corpo instanceof FormData
  const headers = new Headers()
  if (metodo !== 'GET') {
    // O token muda ao entrar e ao sair: ler do cookie a cada envio.
    const token = tokenCsrf()
    if (token) headers.set('X-XSRF-TOKEN', token)
  }
  if (corpo !== undefined && !formulario) headers.set('Content-Type', 'application/json')

  let resposta: Response
  let texto: string
  try {
    resposta = await fetch(caminho, {
      method: metodo,
      headers,
      body: corpo === undefined ? undefined : formulario ? corpo : JSON.stringify(corpo),
      signal: AbortSignal.timeout(limiteMs),
    })
    texto = await resposta.text()
  } catch (erro) {
    throw new ErroSemInternet(erro instanceof DOMException && erro.name === 'TimeoutError')
  }

  let dados: unknown
  try {
    dados = texto ? JSON.parse(texto) : undefined
  } catch {
    // Página HTML no lugar do JSON, mesmo com 200, também é erro.
    throw lerErro(resposta.ok ? 502 : resposta.status, undefined)
  }
  if (!resposta.ok) throw lerErro(resposta.status, dados)
  return dados
}

const EU = '/api/acesso/eu'
const ENTRAR = '/api/acesso/entrar'

function avisarPerdaDeAcesso(caminho: string, erro: ErroApi) {
  // Na tela de entrar, quem mostra a mensagem é o próprio formulário.
  if (caminho === ENTRAR) return
  if (erro.codigo === 'LOJA_SUSPENSA') aoPerderAcesso.lojaSuspensa?.(erro.message)
  else if (erro.codigo === 'TROCAR_SENHA') aoPerderAcesso.trocarSenha?.()
  // Em /eu, 401 só quer dizer que ninguém entrou ainda.
  else if (erro.codigo === 'NAO_AUTENTICADO' && caminho !== EU) {
    aoPerderAcesso.sessaoTerminou?.(erro.message)
  }
}

/** Usada só pelos arquivos de api/. As telas chamam publico, acesso, painel e admin. */
export async function chamar<T>(
  metodo: Metodo,
  caminho: string,
  corpo?: unknown,
  limiteMs?: number,
): Promise<T> {
  try {
    try {
      return (await enviar(metodo, caminho, corpo, limiteMs)) as T
    } catch (erro) {
      if (!(erro instanceof ErroApi) || erro.codigo !== 'CSRF_INVALIDO') throw erro
      // /eu devolve um cookie novo até quando responde 401.
      await enviar('GET', EU).catch((erroEu: unknown) => {
        if (erroEu instanceof ErroSemInternet) throw erroEu
      })
      return (await enviar(metodo, caminho, corpo, limiteMs)) as T
    }
  } catch (erro) {
    if (erro instanceof ErroApi) avisarPerdaDeAcesso(caminho, erro)
    throw erro
  }
}
