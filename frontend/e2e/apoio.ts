import { randomBytes, randomInt } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { request as chamarHttp } from 'node:http'
import { fileURLToPath } from 'node:url'
import {
  test as base,
  expect as esperar,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
  type Route,
} from '@playwright/test'
import type {
  Atendimento,
  Cores,
  HortoCriado,
  HortoDetalhe,
  LojaPublica,
  Modelo,
  PedidoCriado,
  PedidoEntrada,
  ProdutoEntrada,
  ProdutoPainel,
  VisualAdmin,
} from '../src/api/tipos'
import { ESTILOS } from '../src/tema/estilos'

// Trace e retrato da página guardam o que foi digitado e a senha provisória mostrada na tela.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1'

/** O Vite compila cada tela no primeiro acesso. */
export const expect = esperar.configure({ timeout: 20_000 })

/** 5181 é o Vite. Com o site dentro do servidor (E2E_PORTA=8091), vale a CSP de verdade. */
const PORTA = process.env.E2E_PORTA ?? '5181'
export const ADMIN = `http://admin.localhost:${PORTA}`
export const PAINEL = `http://painel.localhost:${PORTA}`
export const enderecoDaLoja = (slug: string) => `http://${slug}.localhost:${PORTA}`

const foto = (nome: string) =>
  fileURLToPath(new URL(`../../backend/src/main/resources/db/demo/fotos/${nome}`, import.meta.url))
export const FOTO = foto('rosas.jpg')

export const MODELOS = Object.keys(ESTILOS) as Modelo[]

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

  /** Pelo painel, como a tela faz. Devolve o id. */
  async enviarFoto(arquivo: string) {
    const { status, id } = await this.pagina.evaluate(async (texto) => {
      const bytes = Uint8Array.from(atob(texto), (letra) => letra.charCodeAt(0))
      const formulario = new FormData()
      formulario.append('arquivo', new Blob([bytes], { type: 'image/jpeg' }), 'foto.jpg')
      const token = /(?:^|;\s*)XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1] ?? ''
      const resposta = await fetch('/api/painel/midia', {
        method: 'POST',
        headers: { 'X-XSRF-TOKEN': decodeURIComponent(token) },
        body: formulario,
      })
      const corpo = (await resposta.json()) as { id?: string }
      return { status: resposta.status, id: corpo.id }
    }, readFileSync(arquivo).toString('base64'))
    if (!id) throw new Error(`Foto recusada: ${status}`)
    return id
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
      ocasioes: [],
      luz: [],
      cor: null,
      ...resto,
    })
  }

  mudarPreco(produto: ProdutoPainel, precoCentavos: number) {
    const { nome, categoria, descricao, tamanho, cuidados, fotoId, ocasioes, luz, cor, versao } = produto
    return this.painel.exigir<ProdutoPainel>('PUT', `/api/painel/produtos/${produto.id}`, {
      nome,
      categoria,
      descricao,
      tamanho,
      cuidados,
      fotoId,
      ocasioes,
      luz,
      cor,
      versao,
      precoCentavos,
    })
  }

  /** Pela API da administração, com as cores e a letra do estilo. */
  async vestir(admin: Api, modelo: Modelo, resto: Partial<VisualAdmin> = {}) {
    const caminho = `/api/admin/hortos/${this.id}`
    const { visual } = await admin.exigir<HortoDetalhe>('GET', caminho)
    const { cores, letra, cantos } = ESTILOS[modelo]
    return admin.exigir<VisualAdmin>('PUT', `${caminho}/visual`, {
      ...visual,
      modelo,
      cores,
      letra,
      cantos,
      ...resto,
    })
  }

  /** Horto novo só faz retirada. */
  async oferecerEntrega() {
    const { diasSemana, antecedenciaDias, horaLimite, fazRetirada, versao } =
      await this.painel.exigir<Atendimento>('GET', '/api/painel/atendimento')
    await this.painel.exigir('PUT', '/api/painel/atendimento', {
      diasSemana,
      antecedenciaDias,
      horaLimite,
      fazRetirada,
      fazEntrega: true,
      versao,
    })
  }

  oferecerAssinatura() {
    return this.painel.exigir('PUT', '/api/painel/clube', {
      ativo: true,
      descontoSemanal: 10,
      descontoQuinzenal: 5,
      tamanhos: [
        { tamanho: 'P', nome: 'Pequena', apoio: null, precoCentavos: 7900 },
        { tamanho: 'M', nome: 'Média', apoio: 'Enche um vaso', precoCentavos: 11_900 },
      ],
      versao: 0,
    })
  }
}

export async function criarHorto(
  browser: Browser,
  admin: Api,
  { modelo = 'PETALA', cores = ESTILOS[modelo].cores }: { modelo?: Modelo; cores?: Cores } = {},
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

/**
 * O servidor aceita 20 pedidos por IP a cada 10 minutos, e a suíte inteira já usa 18. Os testes de
 * aviso compram de outro endereço do próprio PC (127.0.x.x), como faria outro cliente.
 */
function deOutroIp(host: string, method: 'GET' | 'POST', caminho: string, corpo = '') {
  return new Promise<{ status: number; body: string }>((pronto, falhou) => {
    const envio = chamarHttp(
      {
        host: '127.0.0.1',
        port: 8091,
        localAddress: `127.0.${randomInt(1, 255)}.${randomInt(1, 255)}`,
        path: caminho,
        method,
        headers: { Host: host, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(corpo) },
      },
      (resposta) => {
        let body = ''
        resposta.setEncoding('utf8')
        resposta.on('data', (parte: string) => (body += parte))
        resposta.on('end', () => pronto({ status: resposta.statusCode ?? 0, body }))
      },
    )
    envio.on('error', falhou)
    envio.end(corpo)
  })
}

/** Para `site.route(...)` no envio do pedido: a compra é a da tela, só o IP muda. */
export async function postarDeOutroIp(rota: Route) {
  const pedido = rota.request()
  const { host, pathname } = new URL(pedido.url())
  const resposta = await deOutroIp(host, 'POST', pathname, pedido.postData() ?? '')
  await rota.fulfill({ ...resposta, contentType: 'application/json' })
}

/** Compra direto no servidor uma unidade de um produto do catálogo, para a primeira data. */
export async function pedirDeOutroIp(horto: Horto, nome: string) {
  const { host } = new URL(horto.site)
  const loja = JSON.parse((await deOutroIp(host, 'GET', '/api/publico/loja')).body) as LojaPublica
  const produto = loja.produtos.find((um) => um.nome === nome)
  if (!produto) throw new Error('Produto fora do catálogo do teste.')
  const { status, body } = await deOutroIp(
    host,
    'POST',
    '/api/publico/pedidos',
    JSON.stringify({
      chave: crypto.randomUUID(),
      itens: [{ produtoId: produto.id, quantidade: 1 }],
      dataDesejada: loja.datas.primeira,
      periodo: 'MANHA',
      modalidade: 'RETIRADA',
      clube: null,
      totalVistoCentavos: produto.precoCentavos,
    } satisfies PedidoEntrada),
  )
  if (status !== 201) throw new Error(`Pedido recusado: ${status}`)
  return JSON.parse(body) as PedidoCriado
}

/** Do mais antigo para o mais novo: a loja mostra ao contrário. Cada marca tem o próprio produto. */
const CATALOGO: (Partial<ProdutoEntrada> & { nome: string; precoCentavos: number; foto: string })[] = [
  { nome: 'Vaso de barro', precoCentavos: 3990, foto: 'roseta.jpg', categoria: 'VASOS' },
  { nome: 'Lírio aceso', precoCentavos: 9900, foto: 'lirio-fogo.jpg', categoria: 'ARRANJOS' },
  { nome: 'Dálias rosa', precoCentavos: 12_900, foto: 'dalia-pink.jpg' },
  { nome: 'Tulipas', precoCentavos: 10_900, foto: 'tulipas-rosa-vivo.jpg' },
  { nome: 'Rosas de amor', precoCentavos: 8900, foto: 'rosas.jpg', ocasioes: ['AMOR'], luz: ['SOMBRA'], cor: 'AMARELO' },
  { nome: 'Flores da mãe', precoCentavos: 14_900, foto: 'alstro.jpg', ocasioes: ['MAE'], luz: ['CLARO'], cor: 'VERMELHO' },
  { nome: 'Buquê da festa', precoCentavos: 17_900, foto: 'azul.jpg', ocasioes: ['ANIVERSARIO'], luz: ['MANHA'], cor: 'AZUL' },
  { nome: 'Girassóis', precoCentavos: 21_900, foto: 'girassol.jpg', ocasioes: ['DESCULPA'], luz: ['PLENO'], cor: 'ROSA' },
]

/** Oito produtos com foto, marcados para a ideia própria de cada estilo, e a assinatura ligada. */
async function encher(horto: Horto) {
  for (const { nome, precoCentavos, foto: arquivo, ...resto } of CATALOGO) {
    const fotoId = await horto.painel.enviarFoto(foto(arquivo))
    await horto.criarProduto(nome, precoCentavos, { ...resto, fotoId })
  }
  await horto.oferecerEntrega()
  await horto.oferecerAssinatura()
}

interface DoTeste {
  /** Abre uma página em contexto próprio. Nada sai do computador: wa.me é imitado, o resto é barrado. */
  abrir: (endereco: string, guardado?: Guardado, opcoes?: BrowserContextOptions) => Promise<Page>
  /** Erros de JavaScript e do console, de todas as páginas do teste. */
  problemas: string[]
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
      await encher(horto)
      await usar(horto)
      await horto.painel.fechar()
    },
    { scope: 'worker', timeout: 120_000 },
  ],

  // eslint-disable-next-line no-empty-pattern -- o Playwright exige a desestruturação.
  conversas: async ({}, usar) => {
    await usar([])
  },

  // eslint-disable-next-line no-empty-pattern -- idem.
  problemas: async ({}, usar) => {
    await usar([])
  },

  abrir: async ({ browser, conversas, problemas }, usar) => {
    const contextos: BrowserContext[] = []
    await usar(async (endereco, storageState, opcoes) => {
      const contexto = await browser.newContext({ storageState, ...opcoes })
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
      contexto.on('weberror', (erro) => problemas.push(erro.error().message))
      contexto.on('console', (mensagem) => {
        if (mensagem.type() === 'error') problemas.push(mensagem.text())
      })
      const pagina = await contexto.newPage()
      await pagina.goto(endereco)
      return pagina
    })
    await Promise.all(contextos.map((contexto) => contexto.close()))
  },
})
