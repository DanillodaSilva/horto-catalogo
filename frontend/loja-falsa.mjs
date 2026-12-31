// Lojas de exemplo sem backend nem banco, com os dados e as fotos da carga de demonstração.
//   npm run build && npm run loja-falsa      -> http://petala.localhost:5191 (e mata, cores, traco...)
//   npm run loja-falsa -- --porta 8091       -> só a API, para usar com o Vite em http://petala.localhost:5181
// Serve o site gerado com os mesmos cabeçalhos do servidor de verdade (docs/contratos.md, 5.3),
// para a CSP valer aqui também. http://admin.localhost:5191/hortos/1/visual abre o editor.
import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { ESTILOS } from './src/tema/estilos.ts'

const DEMO = new URL('../backend/src/main/resources/db/demo/', import.meta.url)
const DIST = new URL('./dist/', import.meta.url)

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join('; ')
const CABECALHOS = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
}
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}

const { hortos } = JSON.parse(readFileSync(new URL('hortos.json', DEMO), 'utf8'))
const SEMANA = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB']

function daquiA(dias) {
  const dia = new Date(Date.now() + dias * 24 * 60 * 60_000)
  return dia.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
}
/** A loja não atende no domingo. */
function semDomingo(dias) {
  return new Date(`${daquiA(dias)}T12:00:00Z`).getUTCDay() === 0 ? daquiA(dias + 1) : daquiA(dias)
}

function lojaPublica(horto) {
  const { modelo } = horto.visual
  const { capa, logo, ...visual } = horto.visual
  const { letra, cantos, cores } = ESTILOS[modelo]
  const { ativo, tamanhos, descontoSemanal, descontoQuinzenal } = horto.clube ?? {}
  return {
    nome: horto.nome,
    cidade: horto.cidade,
    whatsapp: horto.whatsapp,
    endereco: `https://${horto.slug}.exemplo.com`,
    visual: {
      frase: 'Flores para alegrar o dia',
      apoio: null,
      sobre: null,
      cores,
      letra,
      cantos,
      ...visual,
      capaId: capa ?? null,
      logoId: logo ?? null,
    },
    fazRetirada: true,
    fazEntrega: true,
    datas: {
      primeiras: [semDomingo(1)],
      primeira: semDomingo(1),
      ultima: semDomingo(60),
      diasSemana: SEMANA,
    },
    produtos: horto.produtos.map(({ foto, ...produto }, indice) => ({
      descricao: null,
      tamanho: null,
      cuidados: null,
      emFalta: false,
      ocasioes: [],
      luz: [],
      cor: null,
      ...produto,
      id: indice + 1,
      fotoId: foto ?? null,
    })),
    clube: ativo ? { tamanhos, descontoSemanal, descontoQuinzenal } : null,
  }
}

/** Pelo estilo ("petala") ou pelo endereço ("flordeexemplo"). */
function acharHorto(nome) {
  return hortos.find(({ slug, visual }) => slug === nome || visual.modelo.toLowerCase() === nome)
}

function gravarPedido(loja, entrada) {
  const itens = entrada.itens.map(({ produtoId, quantidade }) => {
    const { nome, precoCentavos } = loja.produtos.find(({ id }) => id === produtoId)
    return { nome, precoCentavos, quantidade, subtotalCentavos: precoCentavos * quantidade }
  })
  const { clube, dataDesejada, periodo, modalidade, totalVistoCentavos } = entrada
  const tamanho = loja.clube?.tamanhos.find((opcao) => opcao.tamanho === clube?.tamanho)
  return {
    numero: 12,
    itens,
    totalCentavos: totalVistoCentavos,
    dataDesejada,
    periodo,
    modalidade,
    clube: clube && {
      tamanho: clube.tamanho,
      ritmo: clube.ritmo,
      nome: tamanho.nome,
      centavos: clube.vistoCentavos,
    },
  }
}

function paraAdmin(horto, id) {
  const loja = lojaPublica(horto)
  const { nome, cidade, whatsapp, endereco, visual, produtos } = loja
  const comum = { id, slug: horto.slug, nome, email: horto.email, status: 'ATIVA', endereco }
  return {
    resumo: { ...comum, visual, produtos: produtos.length, pedidos: 0, pedidosNoMes: 0, vendasNoMes: 0 },
    detalhe: {
      ...comum,
      cidade,
      whatsapp,
      versao: 0,
      enderecoIncluso: endereco,
      fazRetirada: true,
      fazEntrega: true,
      diasSemana: SEMANA,
      visual: { ...visual, versao: 0 },
      dominio: null,
      produtosPrevia: produtos,
    },
  }
}

function apiDoAdmin(caminho) {
  if (caminho === '/api/acesso/eu') {
    return { papel: 'ADMIN', email: 'admin@exemplo.com', trocarSenha: false, loja: null }
  }
  const todos = hortos.map((horto, indice) => paraAdmin(horto, indice + 1))
  if (caminho === '/api/admin/hortos') {
    const resumo = { noAr: todos.length, pausados: 0, pedidosRecebidos: 0, pedidosNoMes: 0, vendasNoMes: 0 }
    return { resumo, hortos: todos.map(({ resumo: horto }) => horto) }
  }
  const id = /^\/api\/admin\/hortos\/(\d+)$/.exec(caminho)?.[1]
  return id && todos[Number(id) - 1]?.detalhe
}

async function lerCorpo(pedido) {
  const partes = []
  for await (const parte of pedido) partes.push(parte)
  return Buffer.concat(partes)
}

/** `fotos`: já reduzidas, por "nome/tamanho". Sem elas, a original serve a todos os tamanhos. */
export function abrirServidor(porta, { fotos = new Map(), aoPedir = () => {} } = {}) {
  const servidor = createServer((pedido, resposta) => {
    const { pathname } = new URL(pedido.url, 'http://x')
    const alvo = pedido.headers['x-dev-host'] ?? pedido.headers.host.split(/[.:]/)[0]

    const enviar = (status, tipo, corpo, mais = {}) => {
      const comprime = /text|json|javascript|svg/.test(tipo)
      resposta.writeHead(status, {
        'Content-Type': tipo,
        ...(comprime && { 'Content-Encoding': 'gzip' }),
        ...mais,
      })
      resposta.end(comprime ? gzipSync(corpo) : corpo)
    }
    const json = (status, corpo) => enviar(status, 'application/json', JSON.stringify(corpo))
    const naoAchou = () => json(404, { codigo: 'NAO_ENCONTRADO', mensagem: 'Não encontrado.', campos: {} })

    async function responder() {
      const horto = acharHorto(alvo)
      if (pathname === '/api/publico/pedidos' && horto) {
        const entrada = JSON.parse((await lerCorpo(pedido)).toString())
        aoPedir(entrada)
        return json(201, gravarPedido(lojaPublica(horto), entrada))
      }
      if (pathname === '/api/publico/loja' && horto) return json(200, lojaPublica(horto))
      if (pathname.startsWith('/api/')) {
        const corpo = alvo === 'admin' && apiDoAdmin(pathname)
        return corpo ? json(200, corpo) : naoAchou()
      }

      const foto = /^\/midia\/([\w-]+\.jpg)\/(pequena|media|grande|logo)$/.exec(pathname)
      if (foto) {
        const [, nome, tamanho] = foto
        const cache = { 'Cache-Control': 'public, max-age=31536000, immutable' }
        const reduzida = fotos.get(`${nome}/${tamanho}`)
        if (reduzida) return enviar(200, 'image/jpeg', reduzida, cache)
        const arquivo = new URL(`fotos/${nome}`, DEMO)
        if (!existsSync(arquivo)) return naoAchou()
        resposta.writeHead(200, { 'Content-Type': 'image/jpeg', ...cache })
        return createReadStream(arquivo).pipe(resposta)
      }
      if (/^\/assets\/[\w.-]+$/.test(pathname) && existsSync(new URL(`.${pathname}`, DIST))) {
        return enviar(200, TIPOS[extname(pathname)], readFileSync(new URL(`.${pathname}`, DIST)), {
          ...CABECALHOS,
          'Cache-Control': 'public, max-age=31536000, immutable',
        })
      }
      if (!existsSync(new URL('index.html', DIST))) return naoAchou()
      const contexto = horto ? 'LOJA' : alvo === 'admin' ? 'ADMIN' : 'DESCONHECIDO'
      const inicio = horto
        ? '<link rel="preload" href="/api/publico/loja" as="fetch" crossorigin>'
        : ''
      const pagina = readFileSync(new URL('index.html', DIST), 'utf8').replace(
        /<!--app:inicio-->.*<!--app:fim-->/s,
        `<title>${horto?.nome ?? 'Horto'}</title><meta name="app:contexto" content="${contexto}">${inicio}`,
      )
      return enviar(200, TIPOS['.html'], pagina, { ...CABECALHOS, 'Cache-Control': 'no-cache' })
    }
    responder().catch((erro) => {
      console.error(erro)
      if (!resposta.headersSent) resposta.writeHead(500)
      resposta.end()
    })
  })
  return new Promise((pronto) => servidor.listen(porta, '127.0.0.1', () => pronto(servidor)))
}

export const NOMES_DOS_ESTILOS = Object.keys(ESTILOS).map((modelo) => modelo.toLowerCase())
/** Fotos de uma loja, para reduzir antes de medir. */
export function fotosDaLoja(nome) {
  const loja = lojaPublica(acharHorto(nome))
  return [loja.visual.capaId, ...loja.produtos.map(({ fotoId }) => fotoId)].filter(Boolean)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const indice = process.argv.indexOf('--porta')
  const porta = indice > 0 ? Number(process.argv[indice + 1]) : 5191
  await abrirServidor(porta, {
    // Só para conferir à mão. São dados de exemplo.
    aoPedir: (entrada) => console.log('Pedido recebido:', JSON.stringify(entrada)),
  })
  for (const nome of [...NOMES_DOS_ESTILOS, 'admin']) console.log(`http://${nome}.localhost:${porta}`)
}
