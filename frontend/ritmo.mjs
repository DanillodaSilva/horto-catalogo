// Mede a fluidez da loja no Chrome instalado: 390 x 844, processador 4 vezes mais lento.
//   npm run build && npm run ritmo                          -> os seis estilos, um por vez
//   npm run ritmo -- --estilo petala --momento cena,rolagem --rodadas 1
// Momentos: abertura, parada, rolagem, sacola, cena, bola (só MATA), rodape e carga (4G lento, layout
// e resposta ao toque). Um estilo com um momento leva menos de 1 minuto:
//   npm run ritmo -- --estilo mata --momento bola
// Usa as lojas de exemplo de loja-falsa.mjs, sem backend. Nenhum outro site é alcançado.
// Uma placa de vídeo de PC não é a de um celular: confira também em um aparelho de verdade.
/* global window, document, requestAnimationFrame, createImageBitmap -- rodam na página */
import { chromium } from '@playwright/test'
import { abrirServidor, fotosDaLoja, NOMES_DOS_ESTILOS } from './loja-falsa.mjs'

/** Mínimo de quadros por segundo, na média. */
const METAS = { abertura: 55, parada: 55, rolagem: 50, sacola: 55, cena: 50, bola: 55, rodape: 50 }
const MOMENTOS = [...Object.keys(METAS), 'carga']
const QUADRO_P95_MS = 34
const QUADRO_PIOR_MS = 150
/** Os momentos do ajuste do teste são mais exigentes no pior quadro. */
const PIOR_DO_MOMENTO = { bola: 100, rodape: 100 }
const TAREFA_MS = 100
const LCP_MS = 2500
const CLS = 0.1
const TOQUE_MS = 200
/** Momentos que nem todo estilo tem. */
const EXISTE = {
  abertura: (estilo) => estilo !== 'mata',
  bola: (estilo) => estilo === 'mata',
}
const PORTA = 5192

function opcao(nome, padrao) {
  const indice = process.argv.indexOf(`--${nome}`)
  return indice > 0 ? process.argv[indice + 1].split(',') : padrao
}
const estilos = opcao('estilo', NOMES_DOS_ESTILOS)
const momentos = opcao('momento', MOMENTOS)
const rodadas = Number(opcao('rodadas', ['3'])[0])
for (const [nome, lista, validos] of [
  ['estilo', estilos, NOMES_DOS_ESTILOS],
  ['momento', momentos, MOMENTOS],
]) {
  const errado = lista.find((item) => !validos.includes(item))
  if (errado) throw new Error(`--${nome} ${errado} não existe. Use: ${validos.join(', ')}.`)
}

/** Roda dentro da página, antes de tudo. */
function medidor() {
  const tarefas = []
  const medidas = { lcp: 0, cls: 0, toque: 0 }
  const observar = (type, usar, mais) =>
    new PerformanceObserver((lista) => lista.getEntries().forEach(usar)).observe({
      type,
      buffered: true,
      ...mais,
    })
  observar('longtask', ({ startTime, duration }) => tarefas.push([startTime, duration]))
  observar('largest-contentful-paint', ({ startTime }) => (medidas.lcp = startTime))
  observar('layout-shift', ({ value, hadRecentInput }) => {
    if (!hadRecentInput) medidas.cls += value
  })
  observar(
    'event',
    ({ interactionId, duration }) => {
      if (interactionId) medidas.toque = Math.max(medidas.toque, duration)
    },
    { durationThreshold: 16 },
  )

  let quadros = null
  /** Guarda os quadros enquanto `seletor` existir, ou até parar(). */
  window.medir = (seletor) => {
    quadros = []
    const atual = quadros
    const quadro = (agora) => {
      if (quadros !== atual) return
      if (!seletor || document.querySelector(seletor)) atual.push(agora)
      else if (atual.length) return void (window.acabou = true)
      requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
  }
  window.parar = () => {
    const tempos = quadros ?? []
    quadros = null
    const inicio = tempos[0] ?? 0
    const fim = tempos.at(-1) ?? 0
    const durante = tarefas.filter(([em, dura]) => em + dura > inicio && em < fim)
    return { tempos, tarefa: Math.max(0, ...durante.map(([, dura]) => dura)) }
  }
  window.medidas = medidas
}

function resumir({ tempos, tarefa }) {
  const passos = tempos.slice(1).map((tempo, indice) => tempo - tempos[indice])
  if (passos.length < 10) throw new Error('Quadros de menos para medir.')
  const ordem = passos.toSorted((a, b) => a - b)
  return {
    fps: (1000 * passos.length) / (tempos.at(-1) - tempos[0]),
    p95: ordem[Math.ceil(ordem.length * 0.95) - 1],
    pior: ordem.at(-1),
    tarefa,
  }
}

const servidor = { fotos: new Map() }
const http = await abrirServidor(PORTA, servidor)
const navegador = await chromium.launch({
  channel: 'chrome',
  // Nada fora daqui, nem o WhatsApp.
  args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE *.localhost'],
})

/** As fotos de 480, 800 e 1200 px que o servidor de verdade faria (TratamentoDeFoto). */
async function reduzirFotos(estilo) {
  const pagina = await navegador.newPage()
  await pagina.goto(`http://${estilo}.localhost:${PORTA}/midia/${fotosDaLoja(estilo)[0]}/grande`)
  for (const nome of new Set(fotosDaLoja(estilo))) {
    if (servidor.fotos.has(`${nome}/pequena`)) continue
    const reduzidas = await pagina.evaluate(async (caminho) => {
      const foto = await createImageBitmap(await (await fetch(caminho)).blob())
      const reduzir = (lado, qualidade = 0.82) => {
        const escala = Math.min(1, lado / Math.max(foto.width, foto.height))
        const tela = document.createElement('canvas')
        tela.width = Math.round(foto.width * escala)
        tela.height = Math.round(foto.height * escala)
        tela.getContext('2d').drawImage(foto, 0, 0, tela.width, tela.height)
        return tela.toDataURL('image/jpeg', qualidade).split(',')[1]
      }
      return { pequena: reduzir(480), media: reduzir(800, 0.72), grande: reduzir(1200) }
    }, `/midia/${nome}/grande`)
    for (const [tamanho, texto] of Object.entries(reduzidas)) {
      servidor.fotos.set(`${nome}/${tamanho}`, Buffer.from(texto, 'base64'))
    }
  }
  await pagina.close()
}

async function abrir(estilo, { comAbertura = false, rede = false } = {}) {
  const contexto = await navegador.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  const pagina = await contexto.newPage()
  pagina.on('pageerror', (erro) => falhas.add(`${estilo}: erro na página: ${erro.message}`))
  await pagina.addInitScript(medidor)
  if (comAbertura) await pagina.addInitScript(() => window.medir('.abertura[data-pronta="true"]'))
  else await pagina.addInitScript(() => sessionStorage.setItem('abertura:v1', '1'))
  const cdp = await contexto.newCDPSession(pagina)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  if (rede) {
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    })
  }
  await pagina.goto(`http://${estilo}.localhost:${PORTA}/`, { waitUntil: 'load' })
  if (!comAbertura) {
    await pagina.locator('[data-sacola]').waitFor()
    await pagina.waitForTimeout(1200)
  }
  return { pagina, cdp, fechar: () => contexto.close() }
}

const primeiro = (pagina, nome) => pagina.getByRole('button', { name: nome }).first()
const porNaSacola = (pagina) => pagina.getByRole('button', { name: /^Colocar .+ na sacola$/ })

/** Com 'touch', o Chrome aceita o gesto e não move a página: mediria uma tela parada. */
async function rolar(pagina, cdp, yDistance) {
  const antes = await pagina.evaluate(() => window.scrollY)
  await cdp.send('Input.synthesizeScrollGesture', {
    x: 195,
    y: 500,
    yDistance,
    speed: 1200,
    gestureSourceType: 'mouse',
  })
  const andou = Math.abs((await pagina.evaluate(() => window.scrollY)) - antes)
  if (andou < 500) throw new Error(`A página só rolou ${Math.round(andou)} px: a medida não vale.`)
}

const MEDIR = {
  // Conta quando começa a se mover: antes, é uma cor parada esperando a letra e a foto.
  async abertura({ pagina }) {
    await pagina.waitForFunction(() => window.acabou, null, { timeout: 15_000 })
  },
  async parada({ pagina }) {
    await pagina.evaluate(() => window.medir())
    await pagina.waitForTimeout(3000)
  },
  async rolagem({ pagina, cdp }) {
    await pagina.evaluate(() => window.medir())
    for (const yDistance of [-2600, 2600]) {
      await rolar(pagina, cdp, yDistance)
    }
  },
  async sacola({ pagina }) {
    await porNaSacola(pagina).first().scrollIntoViewIfNeeded()
    await pagina.waitForTimeout(800)
    await pagina.evaluate(() => window.medir())
    for (let vez = 0; vez < 3; vez++) {
      await porNaSacola(pagina).first().tap()
      await pagina.waitForTimeout(1000)
    }
  },
  async cena({ pagina }) {
    await porNaSacola(pagina).first().tap()
    await pagina.locator('[data-sacola]').tap()
    await primeiro(pagina, 'Preencher entrega').tap()
    await pagina.getByLabel('Seu nome').fill('Pessoa de Exemplo')
    await pagina.getByLabel('Seu WhatsApp').fill('00900000002')
    await pagina.getByLabel('Retirar na loja').check({ force: true })
    await pagina.getByLabel('Manhã').check({ force: true })
    await primeiro(pagina, 'Conferir pedido').tap()
    await pagina.evaluate(() => window.medir('.cena'))
    await primeiro(pagina, 'Enviar no WhatsApp').tap()
    await pagina.locator('.cena').waitFor()
    await pagina.waitForTimeout(2800)
  },
  // Com o dedo, do escuro ao sol em 3 s e de volta em mais 3.
  async bola({ pagina, cdp }) {
    const controle = pagina.locator('.luz-controle')
    await controle.evaluate((elemento) => elemento.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await pagina.waitForTimeout(800)
    const { x, y, width, height } = await controle.boundingBox()
    const ponto = (posicao) => [{ x: x + 23 + (width - 46) * posicao, y: y + height / 2 }]
    const tocar = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    await tocar('touchStart', ponto(0))
    await pagina.waitForTimeout(600)
    await pagina.evaluate(() => window.medir())
    const inicio = performance.now()
    for (let passou = 0; passou < 6000; passou = performance.now() - inicio) {
      await tocar('touchMove', ponto(passou < 3000 ? passou / 3000 : 2 - passou / 3000))
    }
    const chegou = await pagina.locator('.luz-controle input').inputValue()
    if (chegou !== '0') throw new Error('A bola não acompanhou o dedo: a medida não vale.')
    await tocar('touchEnd', [])
  },
  async rodape({ pagina, cdp }) {
    await pagina.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight - 3 * window.innerHeight, behavior: 'instant' }),
    )
    await pagina.waitForTimeout(1500)
    await pagina.evaluate(() => window.medir())
    await rolar(pagina, cdp, -2600)
    await pagina.locator('.rodape[data-enfeite="pronto"]').waitFor()
    await pagina.waitForTimeout(3000)
  },
}

async function medirCarga(estilo) {
  const { pagina, fechar } = await abrir(estilo, { rede: true })
  await pagina.waitForLoadState('networkidle')
  const { lcp } = await pagina.evaluate(() => window.medidas)
  await pagina.mouse.wheel(0, 900)
  await pagina.waitForTimeout(500)
  await porNaSacola(pagina).first().tap()
  await pagina.locator('[data-sacola]').tap()
  await pagina.getByRole('dialog').waitFor()
  await pagina.waitForTimeout(500)
  const { cls, toque } = await pagina.evaluate(() => window.medidas)
  await fechar()
  return { lcp, cls, toque }
}

const mediana = (valores) => valores.toSorted((a, b) => a - b)[Math.floor(valores.length / 2)]
/** Mediana de cada medida, em separado. */
const juntar = (medidas) =>
  Object.fromEntries(
    Object.keys(medidas[0]).map((nome) => [nome, mediana(medidas.map((medida) => medida[nome]))]),
  )

const falhas = new Set()
const tabela = []
const cargas = []

try {
  for (const estilo of estilos) {
    await reduzirFotos(estilo)
    for (const momento of momentos) {
      if (EXISTE[momento]?.(estilo) === false) continue
      const medidas = []
      for (let rodada = 0; rodada < rodadas; rodada++) {
        if (momento === 'carga') {
          medidas.push(await medirCarga(estilo))
          continue
        }
        const loja = await abrir(estilo, { comAbertura: momento === 'abertura' })
        await MEDIR[momento](loja)
        medidas.push(resumir(await loja.pagina.evaluate(() => window.parar())))
        // No modo leve quase nada se move: a medida pareceria boa sem ser.
        if (await loja.pagina.evaluate(() => sessionStorage.getItem('leve:v1'))) {
          falhas.add(`${estilo}, ${momento}: ficou lento a ponto de ligar o modo leve.`)
        }
        await loja.fechar()
      }

      const medida = juntar(medidas)
      const exigir = (certo, texto) => certo || falhas.add(`${estilo}, ${momento}: ${texto}`)
      if (momento === 'carga') {
        const { lcp, cls, toque } = medida
        exigir(lcp > 0 && lcp <= LCP_MS, `maior conteúdo em ${Math.round(lcp)} ms (até ${LCP_MS}).`)
        exigir(cls <= CLS, `layout deslocou ${cls.toFixed(3)} (até ${CLS}).`)
        exigir(toque <= TOQUE_MS, `resposta ao toque em ${toque} ms (até ${TOQUE_MS}).`)
        cargas.push({
          estilo,
          'maior conteúdo (ms)': Math.round(lcp),
          deslocamento: Number(cls.toFixed(3)),
          'toque (ms)': toque,
        })
        continue
      }
      const { fps, p95, pior, tarefa } = medida
      exigir(fps >= METAS[momento], `${fps.toFixed(1)} quadros por segundo (mínimo ${METAS[momento]}).`)
      exigir(p95 <= QUADRO_P95_MS, `95% dos quadros em até ${p95.toFixed(0)} ms (até ${QUADRO_P95_MS}).`)
      const piorAceito = PIOR_DO_MOMENTO[momento] ?? QUADRO_PIOR_MS
      exigir(pior <= piorAceito, `quadro de ${pior.toFixed(0)} ms (até ${piorAceito}).`)
      exigir(tarefa <= TAREFA_MS, `tarefa de ${tarefa.toFixed(0)} ms (até ${TAREFA_MS}).`)
      tabela.push({
        estilo,
        momento,
        'quadros/s': Number(fps.toFixed(1)),
        meta: METAS[momento],
        '95% até (ms)': Math.round(p95),
        'pior (ms)': Math.round(pior),
        'tarefa (ms)': Math.round(tarefa),
      })
    }
  }
} finally {
  await navegador.close()
  http.close()
}

console.log(`Mediana de ${rodadas} rodada(s), 390 x 844, processador 4 vezes mais lento`)
if (tabela.length) console.table(tabela)
if (cargas.length) console.table(cargas)
if (falhas.size) {
  console.error(`Fora da meta:\n${[...falhas].join('\n')}`)
  process.exit(1)
}
console.log('Tudo dentro da meta.')
