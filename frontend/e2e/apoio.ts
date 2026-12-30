import { randomBytes, randomInt } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import {
  test as base,
  expect as esperar,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test'
import type {
  Cores,
  HortoCriado,
  LojaPublica,
  Modelo,
  PedidoCriado,
  PedidoEntrada,
  ProdutoEntrada,
  ProdutoPainel,
} from '../src/api/tipos'

// Trace e retrato da página guardam o que foi digitado e a senha provisória mostrada na tela.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1'

/** O Vite compila cada tela no primeiro acesso. */
export const expect = esperar.configure({ timeout: 20_000 })

export const ADMIN = 'http://admin.localhost:5181'
export const PAINEL = 'http://painel.localhost:5181'
export const enderecoDaLoja = (slug: string) => `http://${slug}.localhost:5181`

export const FOTO = fileURLToPath(
  new URL('../../backend/src/main/resources/db/demo/fotos/rosas.jpg', import.meta.url),
)

export const JARDIM: Cores = {
  fundo: '#faf5e6',
  papel: '#fffdf6',
  faixa: '#e1ebd3',
  botao: '#c3d8ae',
  preco: '#4d693b',
  texto: '#463729',
  contorno: '#b58e62',
  abertura: '#463729',
}
export const MATA: Cores = {
  fundo: '#f1f3e8',
  papel: '#fcfdf7',
  faixa: '#d5e0c6',
  botao: '#35573c',
  preco: '#35573c',
  texto: '#26331f',
  contorno: '#8f9c74',
  abertura: '#26331f',
}

/** Só letras e números, para caber no endereço. */
export const sorteio = () => `${Date.now().toString(36)}${randomInt(36 ** 3).toString(36)}`
export const novaSenha = () => randomBytes(18).toString('base64url')

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE'
interface Resposta {
  status: number
  corpo: unknown
}
export type Guardado = Awaited<ReturnType<BrowserContext['storageState']>>

/**
 * Chama a API de dentro do navegador, no endereço certo: é ele que resolve *.localhost,
 * guarda os cookies e manda o CSRF, igual ao site.
 */
export class Api {
  private constructor(
    private readonly contexto: BrowserContext,
    private readonly pagina: Page,
  ) {}

  static async abrir(browser: Browser, origem: string, guardado?: Guardado) {
    const contexto = await browser.newContext({ storageState: guardado })
    const pagina = await contexto.newPage()
    await pagina.route('**/em-branco', (rota) =>
      rota.fulfill({ contentType: 'text/html', body: '<!doctype html><title>teste</title>' }),
    )
    await pagina.goto(`${origem}/em-branco`)
    return new Api(contexto, pagina)
  }

  chamar(metodo: Metodo, caminho: string, corpo?: unknown): Promise<Resposta> {
    return this.pagina.evaluate(
      async ([m, c, dados]) => {
        const token = /(?:^|;\s*)XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1]
        const resposta = await fetch(c, {
          method: m,
          headers: {
            ...(dados === undefined ? {} : { 'Content-Type': 'application/json' }),
            ...(token ? { 'X-XSRF-TOKEN': decodeURIComponent(token) } : {}),
          },
          body: dados === undefined ? undefined : JSON.stringify(dados),
        })
        const texto = await resposta.text()
        return { status: resposta.status, corpo: texto ? (JSON.parse(texto) as unknown) : null }
      },
      [metodo, caminho, corpo] as const,
    )
  }

  /** Falha com o código do erro, nunca com o que foi enviado. */
  async exigir<T>(metodo: Metodo, caminho: string, corpo?: unknown): Promise<T> {
    const { status, corpo: dados } = await this.chamar(metodo, caminho, corpo)
    if (status >= 400) {
      const codigo = (dados as { codigo?: string } | null)?.codigo ?? 'sem código'
      throw new Error(`${metodo} ${caminho}: ${status} ${codigo}`)
    }
    return dados as T
  }

  async entrar(email: string, senha: string) {
    await this.chamar('GET', '/api/acesso/eu')
    await this.exigir('POST', '/api/acesso/entrar', { email, senha })
  }

  guardar() {
    return this.contexto.storageState()
  }

  fechar() {
    return this.contexto.close()
  }
}

function doAmbiente(nome: string) {
  const valor = process.env[nome]
  if (!valor) throw new Error(`Falta a variável de ambiente ${nome}.`)
  return valor
}

/** Um horto de teste, com a senha já trocada e a sessão do painel aberta. */
export class Horto {
  constructor(
    readonly id: number,
    readonly slug: string,
    readonly nome: string,
    readonly email: string,
    readonly senha: string,
    readonly whatsapp: string,
    readonly painel: Api,
  ) {}

  get site() {
    return enderecoDaLoja(this.slug)
  }

  criarProduto(nome: string, precoCentavos: number, resto: Partial<ProdutoEntrada> = {}) {
    return this.painel.exigir<ProdutoPainel>('POST', '/api/painel/produtos', {
      nome,
      precoCentavos,
      categoria: 'BUQUES',
      descricao: null,
      tamanho: null,
      cuidados: null,
      fotoId: null,
      ...resto,
    })
  }

  mudarPreco(produto: ProdutoPainel, precoCentavos: number) {
    const { nome, categoria, descricao, tamanho, cuidados, fotoId, versao } = produto
    return this.painel.exigir<ProdutoPainel>('PUT', `/api/painel/produtos/${produto.id}`, {
      nome,
      categoria,
      descricao,
      tamanho,
      cuidados,
      fotoId,
      versao,
      precoCentavos,
    })
  }
}

export async function criarHorto(
  browser: Browser,
  admin: Api,
  { modelo = 'PETALA', cores = JARDIM }: { modelo?: Modelo; cores?: Cores } = {},
) {
  const marca = sorteio()
  const slug = `teste${marca}`
  const nome = `Teste ${marca}`
  const email = `dono-${marca}@exemplo.com`
  // DDD 00 não existe: o número nunca é de alguém.
  const whatsapp = `55009${randomInt(10 ** 7, 10 ** 8)}`
  const { horto, senhaProvisoria } = await admin.exigir<HortoCriado>('POST', '/api/admin/hortos', {
    nome,
    cidade: 'Centro',
    whatsapp,
    email,
    slug,
    modelo,
    cores,
  })
  const painel = await Api.abrir(browser, PAINEL)
  const senha = novaSenha()
  await painel.entrar(email, senhaProvisoria)
  await painel.exigir('PUT', '/api/acesso/senha', {
    senhaAtual: senhaProvisoria,
    senhaNova: senha,
  })
  return new Horto(horto.id, slug, nome, email, senha, whatsapp, painel)
}

/** Registra um pedido como o site faz, com a primeira data que a loja oferece. */
export async function pedir(browser: Browser, horto: Horto, itens: PedidoEntrada['itens']) {
  const site = await Api.abrir(browser, horto.site)
  try {
    const loja = await site.exigir<LojaPublica>('GET', '/api/publico/loja')
    const total = itens.reduce((soma, { produtoId, quantidade }) => {
      const produto = loja.produtos.find(({ id }) => id === produtoId)
      if (!produto) throw new Error('Produto fora do catálogo do teste.')
      return soma + produto.precoCentavos * quantidade
    }, 0)
    return await site.exigir<PedidoCriado>('POST', '/api/publico/pedidos', {
      chave: crypto.randomUUID(),
      itens,
      dataDesejada: loja.datas.primeira,
      periodo: 'MANHA',
      modalidade: 'RETIRADA',
      clube: null,
      totalVistoCentavos: total,
    } satisfies PedidoEntrada)
  } finally {
    await site.fechar()
  }
}

interface DoTeste {
  /** Abre uma página em contexto próprio. Nada sai do computador: wa.me é imitado, o resto é barrado. */
  abrir: (endereco: string, guardado?: Guardado) => Promise<Page>
  /** Endereços do wa.me que o site tentou abrir. */
  conversas: URL[]
}
interface DoTrabalhador {
  admin: Api
  horto: Horto
}

export const test = base.extend<DoTeste, DoTrabalhador>({
  trace: ['off', { scope: 'worker' }],

  // Uma entrada só por trabalhador: o servidor aceita 30 por IP a cada 15 minutos.
  admin: [
    async ({ browser }, usar) => {
      const admin = await Api.abrir(browser, ADMIN)
      await admin.entrar(doAmbiente('ADMIN_EMAIL'), doAmbiente('ADMIN_SENHA_INICIAL'))
      await usar(admin)
      await admin.fechar()
    },
    { scope: 'worker', timeout: 60_000 },
  ],

  horto: [
    async ({ browser, admin }, usar) => {
      const horto = await criarHorto(browser, admin)
      await usar(horto)
      await horto.painel.fechar()
    },
    { scope: 'worker', timeout: 60_000 },
  ],

  // eslint-disable-next-line no-empty-pattern -- o Playwright exige a desestruturação.
  conversas: async ({}, usar) => {
    await usar([])
  },

  abrir: async ({ browser, conversas }, usar) => {
    const contextos: BrowserContext[] = []
    await usar(async (endereco, storageState) => {
      const contexto = await browser.newContext({ storageState })
      contextos.push(contexto)
      await contexto.route(
        ({ hostname }) => !hostname.endsWith('.localhost'),
        (rota) => {
          const url = new URL(rota.request().url())
          if (url.hostname !== 'wa.me') return rota.abort()
          conversas.push(url)
          return rota.fulfill({ contentType: 'text/html', body: '<h1>WhatsApp de mentira</h1>' })
        },
      )
      const pagina = await contexto.newPage()
      await pagina.goto(endereco)
      return pagina
    })
    await Promise.all(contextos.map((contexto) => contexto.close()))
  },
})
