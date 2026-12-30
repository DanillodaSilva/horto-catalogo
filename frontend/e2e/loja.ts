import type { Locator, Page, Request } from '@playwright/test'
import type { Modelo } from '../src/api/tipos'
import { expect } from './apoio'

export const ehCelular = (pagina: Page) => (pagina.viewportSize()?.width ?? 0) < 768

/** Dedo no celular, mouse no computador. */
export const tocar = (pagina: Page, alvo: Locator) => (ehCelular(pagina) ? alvo.tap() : alvo.click())

export const sacola = (pagina: Page) => pagina.locator('[data-sacola]')

export async function naSacola(pagina: Page, unidades: number) {
  await expect(sacola(pagina)).toHaveAccessibleName(
    `Abrir sacola, ${unidades} ${unidades === 1 ? 'item' : 'itens'}`,
  )
}

/** Pela janela do produto, que também escolhe a quantidade. */
export async function colocarNaSacola(pagina: Page, nome: string, quantidade = 1) {
  await pagina.locator('.cartao h3').getByRole('button', { name: nome, exact: true }).click()
  const janela = pagina.getByRole('dialog', { name: nome })
  await expect(janela).toBeVisible()
  for (let i = 1; i < quantidade; i++) {
    await janela.getByRole('button', { name: 'Mais um' }).click()
  }
  await janela.getByRole('button', { name: 'Colocar na sacola' }).click()
  await expect(janela).toBeHidden()
}

export async function semRolagemLateral(pagina: Page) {
  expect(
    await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)
}

/** Fictícios e fáceis de achar em qualquer lugar onde não deveriam estar. */
export const COMPRA = {
  nome: 'Pessoa Compradora Fictícia',
  telefone: '00900000002',
  telefoneEscrito: '(00) 90000-0002',
  nomeRecebe: 'Quem Recebe Fictício',
  telefoneRecebe: '00900000003',
  telefoneRecebeEscrito: '(00) 90000-0003',
  rua: 'Travessa Inventada',
  numero: '9876',
  complemento: 'Fundos Inventados',
  bairro: 'Bairro Inventado',
  cidade: 'Cidade Inventada',
  referencia: 'Portão imaginário',
  cartao: 'Parabéns "Zé" & Bia #1\nbeijo',
}
/** Pedaços que sobrevivem a JSON e a endereço, escritos ou codificados. */
const PESSOAIS = [
  'Compradora',
  '0900000002',
  '90000-0002',
  'Quem Recebe',
  '0900000003',
  '90000-0003',
  'Travessa',
  '9876',
  'Fundos',
  'Bairro Inventado',
  'Cidade Inventada',
  'imagin',
  'Parab',
]

/** Nome, telefone, endereço ou cartão que aparecerem em `texto`. */
export const pessoaisEm = (texto: string) => {
  let aberto = texto.replaceAll('+', ' ')
  try {
    aberto = decodeURIComponent(aberto)
  } catch {
    // Tem "%" solto: vale o texto como veio.
  }
  return PESSOAIS.filter((pedaco) => texto.includes(pedaco) || aberto.includes(pedaco))
}

/** Tudo que a página pede, menos o WhatsApp: endereço, corpo e cabeçalhos não levam dado pessoal. */
export function vigiarRede(pagina: Page) {
  const achados: string[] = []
  const pedidos: Request[] = []
  pagina.context().on('request', (pedido) => {
    if (new URL(pedido.url()).hostname === 'wa.me') return
    if (pedido.method() === 'POST') pedidos.push(pedido)
    const { referer = '' } = pedido.headers()
    for (const texto of [pedido.url(), pedido.postData() ?? '', referer]) {
      achados.push(...pessoaisEm(texto).map((pedaco) => `${pedido.method()}: ${pedaco}`))
    }
  })
  return { achados, pedidos }
}

/** localStorage, sessionStorage, cookies, endereço, título e histórico. */
export async function nadaGuardado(pagina: Page) {
  const guardado = await pagina.evaluate(() =>
    JSON.stringify([
      { ...localStorage },
      { ...sessionStorage },
      document.cookie,
      location.href,
      document.title,
      history.state,
    ]),
  )
  expect(pessoaisEm(guardado)).toEqual([])
}

export async function abrirSacola(pagina: Page) {
  await sacola(pagina).click()
  return pagina.getByRole('dialog', { name: 'Sacola' })
}

/** Da sacola aberta até a conferência. */
export async function preencher(
  pagina: Page,
  { entrega = true, outraPessoa = false }: { entrega?: boolean; outraPessoa?: boolean } = {},
) {
  await pagina.getByRole('button', { name: 'Preencher entrega' }).click()
  const janela = pagina.getByRole('dialog', { name: 'Entrega' })
  await janela.getByLabel('Seu nome').fill(COMPRA.nome)
  await janela.getByLabel('Seu WhatsApp').fill(COMPRA.telefone)
  await expect(janela.getByLabel('Seu WhatsApp')).toHaveValue(COMPRA.telefoneEscrito)
  if (outraPessoa) {
    await janela.getByText('Outra pessoa').click()
    await janela.getByLabel('Nome de quem recebe').fill(COMPRA.nomeRecebe)
    await janela.getByLabel('Telefone de quem recebe').fill(COMPRA.telefoneRecebe)
  }
  await janela.getByText(entrega ? 'Entregar' : 'Retirar na loja', { exact: true }).click()
  if (entrega) {
    await janela.getByLabel('Rua').fill(COMPRA.rua)
    await janela.getByLabel('Número').fill(COMPRA.numero)
    await janela.getByLabel('Complemento (opcional)').fill(COMPRA.complemento)
    await janela.getByLabel('Bairro').fill(COMPRA.bairro)
    await janela.getByLabel('Cidade').fill(COMPRA.cidade)
    await janela.getByLabel('Ponto de referência (opcional)').fill(COMPRA.referencia)
  }
  await janela.getByText('Manhã', { exact: true }).click()
  await janela.getByLabel('Mensagem (opcional)').fill(COMPRA.cartao)
  const data = await janela.getByLabel('Dia', { exact: true }).inputValue()
  await janela.getByRole('button', { name: 'Conferir pedido' }).click()
  await expect(pagina.getByRole('dialog', { name: 'Seu pedido' })).toBeVisible()
  return data.split('-').reverse().join('/')
}

/** O fim da mensagem, na ordem do contrato. */
export function fimDaMensagem({
  entrega = true,
  outraPessoa = false,
  dia,
}: {
  entrega?: boolean
  outraPessoa?: boolean
  dia: string
}) {
  const { rua, numero, complemento, bairro, cidade } = COMPRA
  return [
    '',
    `Comprador: ${COMPRA.nome}, ${COMPRA.telefoneEscrito}`,
    `Quem recebe: ${outraPessoa ? `${COMPRA.nomeRecebe}, ${COMPRA.telefoneRecebeEscrito}` : 'a mesma pessoa'}`,
    ...(entrega
      ? [
          `Entregar em: ${[rua, numero, complemento, bairro, cidade].join(', ')}`,
          `Referência: ${COMPRA.referencia}`,
        ]
      : ['Vou retirar na loja']),
    `Dia: ${dia}, manhã`,
    `Cartão: "${COMPRA.cartao}"`,
  ]
}

/** Um dedo que arrasta de verdade: o navegador rola, como no celular. */
export async function arrastarComODedo(pagina: Page, alvo: Locator, distancia: number) {
  const area = await alvo.boundingBox()
  if (!area) throw new Error('Sem área para arrastar.')
  const cdp = await pagina.context().newCDPSession(pagina)
  const y = Math.round(area.y + area.height / 2)
  const passos = 20
  const mover = (type: 'touchStart' | 'touchMove', x: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y }] })
  const inicio = Math.round(area.x + area.width / 2 - distancia / 2)
  await mover('touchStart', inicio)
  for (let passo = 1; passo <= passos; passo++) {
    await mover('touchMove', inicio + (distancia * passo) / passos)
    await pagina.waitForTimeout(12)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}

/** Aperta, move e solta de verdade: dedo no celular, mouse no computador. */
export async function dedoOuMouse(pagina: Page) {
  if (!ehCelular(pagina)) {
    return {
      apertar: async (x: number, y: number) => {
        await pagina.mouse.move(x, y)
        await pagina.mouse.down()
      },
      mover: (x: number, y: number) => pagina.mouse.move(x, y),
      soltar: () => pagina.mouse.up(),
    }
  }
  const cdp = await pagina.context().newCDPSession(pagina)
  const tocarEm = async (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) => {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  }
  return {
    apertar: (x: number, y: number) => tocarEm('touchStart', [{ x, y }]),
    mover: (x: number, y: number) => tocarEm('touchMove', [{ x, y }]),
    soltar: () => tocarEm('touchEnd', []),
  }
}

const pressionado = (alvo: Locator, sim: boolean) =>
  expect(alvo).toHaveAttribute('aria-pressed', String(sim))

/** A ideia própria de cada estilo, com mouse ou dedo e, depois, só com o teclado. */
export const IDEIA_PROPRIA: Record<Modelo, (pagina: Page) => Promise<void>> = {
  async PETALA(pagina) {
    const secao = pagina.locator('#ocasiao')
    const produto = secao.locator('.ocasioes-sugestao strong')
    await expect(secao.getByRole('heading')).toHaveText('As flores são para')
    const mae = secao.getByRole('button', { name: 'Minha mãe' })
    await tocar(pagina, mae)
    await pressionado(mae, true)
    await expect(produto).toHaveText('Flores da mãe')
    await secao.getByRole('button', { name: 'Um aniversário' }).focus()
    await pagina.keyboard.press('Enter')
    await expect(produto).toHaveText('Buquê da festa')
    // Trocar rápido não empilha fotos.
    for (const nome of ['Um amor', 'Minha mãe', 'Pedir desculpa', 'Um amor']) {
      await secao.getByRole('button', { name: nome }).click()
    }
    await expect(produto).toHaveText('Rosas de amor')
    await expect(secao.locator('.foto-que-troca')).toHaveCount(1)
    // O bilhete é escrito ao vivo.
    await pagina.getByLabel('Sua mensagem').fill('Escrito agora')
    await expect(pagina.locator('.bilhete')).toHaveText('Escrito agora')
    await pagina.getByRole('button', { name: 'Minha mãe' }).last().click()
    await expect(pagina.locator('.bilhete')).toContainText('Mãe, obrigado')
  },
  async MATA(pagina) {
    const controle = pagina.getByRole('slider', { name: 'Quanta luz tem o seu cantinho?' })
    const plantas = pagina.locator('.luz-plantas')
    await controle.scrollIntoViewIfNeeded()
    const area = await controle.boundingBox()
    if (!area) throw new Error('Controle sem área.')
    const naPonta = { x: area.width - 6, y: area.height / 2 }
    // O toque é da caixa toda: o range de verdade fica por baixo, para teclado e leitor de tela.
    const caixa = pagina.locator('.luz-controle')
    if (ehCelular(pagina)) await caixa.tap({ position: naPonta })
    else await caixa.click({ position: naPonta })
    await expect(controle).toHaveAttribute('aria-valuetext', 'Sol o dia todo')
    await expect(plantas).toContainText('Girassóis')
    await controle.focus()
    await pagina.keyboard.press('Home')
    await expect(controle).toHaveAttribute('aria-valuetext', 'Quase nada de luz')
    await expect(plantas).toContainText('Rosas de amor')
    await pagina.keyboard.press('ArrowRight')
    await expect(controle).toHaveAttribute('aria-valuetext', 'Claro, mas sem sol')
    await expect(plantas).toContainText('Flores da mãe')
  },
  async CORES(pagina) {
    const cores = pagina.getByRole('group', { name: 'Cores' })
    const produto = pagina.locator('.disco-produto strong')
    const rodape = pagina.locator('footer')
    const fundo = () => rodape.evaluate((elemento) => getComputedStyle(elemento).backgroundColor)
    const antes = await fundo()
    const azul = cores.getByRole('button', { name: 'Azul' })
    await tocar(pagina, azul)
    await pressionado(azul, true)
    await expect(produto).toHaveText('Buquê da festa')
    // A loja inteira muda, até o rodapé.
    await expect(pagina.locator('.loja')).toHaveAttribute('data-cor', 'AZUL')
    expect(await fundo()).not.toBe(antes)
    await cores.getByRole('button', { name: 'Vermelho' }).focus()
    await pagina.keyboard.press('Space')
    await expect(produto).toHaveText('Flores da mãe')
    for (const nome of ['Azul', 'Rosa', 'Vermelho', 'Rosa']) {
      await cores.getByRole('button', { name: nome }).click()
    }
    await expect(produto).toHaveText('Girassóis')
    await expect(pagina.locator('.disco .foto-que-troca')).toHaveCount(1)
    await expect(pagina.locator('.fundo-vivo > span')).toHaveCount(0)
  },
  async TRACO(pagina) {
    const fila = pagina.getByRole('region', { name: 'Fila de flores' })
    const rolou = () => fila.evaluate((trilho) => trilho.scrollLeft)
    await fila.scrollIntoViewIfNeeded()
    if (ehCelular(pagina)) {
      await arrastarComODedo(pagina, fila, -220)
      await expect.poll(rolou).toBeGreaterThan(80)
    }
    const proxima = pagina.getByRole('button', { name: 'Próxima' })
    const parou = await rolou()
    await tocar(pagina, proxima)
    await expect.poll(rolou).toBeGreaterThan(parou)
    await proxima.focus()
    for (let i = 0; i < 12 && !(await proxima.getAttribute('aria-disabled')); i++) {
      await pagina.keyboard.press('Enter')
      await pagina.waitForTimeout(500)
    }
    await expect(proxima).toHaveAttribute('aria-disabled', 'true')
    // Param retas.
    await expect
      .poll(() => fila.locator('li').evaluateAll((flores) => flores.map((flor) => (flor as HTMLElement).style.transform)))
      .toEqual(Array(8).fill(''))
    const flor = fila.locator('li button').last()
    await flor.focus()
    await pagina.keyboard.press('Enter')
    await expect(pagina.getByRole('dialog')).toBeVisible()
    await pagina.keyboard.press('Escape')
    await expect(pagina.getByRole('dialog')).toBeHidden()
    await expect(flor).toBeFocused()
  },
  async NOITE(pagina) {
    const luz = pagina.locator('.noite-luz')
    const onde = () => luz.evaluate((camada) => camada.style.transform)
    const acender = pagina.getByRole('button', { name: 'Acender tudo' })
    const antes = await onde()
    if (ehCelular(pagina)) await pagina.touchscreen.tap(12, 200)
    else await pagina.mouse.move(60, 200)
    await expect.poll(onde).not.toBe(antes)
    if (ehCelular(pagina)) {
      // O toque também cai em uma flor, e abre o produto.
      await expect(pagina.getByRole('dialog')).toBeVisible()
      await pagina.keyboard.press('Escape')
      await expect(pagina.getByRole('dialog')).toBeHidden()
    }
    await tocar(pagina, acender)
    const apagar = pagina.getByRole('button', { name: 'Apagar' })
    await expect(apagar).toBeVisible()
    const breu = () => pagina.locator('.noite-breu').evaluate((camada) => getComputedStyle(camada).opacity)
    await expect.poll(breu).toBe('0.15')
    await pagina.keyboard.press('Enter')
    await expect(acender).toBeVisible()
    // Pelo teclado, a luz vai até a flor em foco, e Enter a abre.
    await pagina.locator('.noite-mural button').nth(1).focus()
    await pagina.keyboard.press('Tab')
    await pagina.keyboard.press('Enter')
    await expect(pagina.getByRole('dialog')).toBeVisible()
    await pagina.keyboard.press('Escape')
    await expect(pagina.getByRole('dialog')).toBeHidden()
  },
  async RODA(pagina) {
    const cartao = pagina.locator('.roda-cartao strong')
    const anuncio = pagina.locator('.roda-inicio [aria-live]')
    const disco = pagina.locator('.roda-disco')
    const girar = pagina.getByRole('button', { name: /^(Gira!|Ôôô)$/ })
    const conferir = async (antes: string) => {
      await expect(girar).toHaveText('Gira!')
      const sorteado = await cartao.innerText()
      expect(sorteado).not.toBe(antes)
      await expect(anuncio).toContainText(sorteado)
      // A pétala que parou no alto é a do cartão: a volta termina em múltiplo de 45 graus.
      const giro = Number(await disco.getAttribute('data-giro'))
      expect(giro % 45).toBe(0)
      const noAlto = await disco.evaluate((elemento, graus) => {
        const fotos = [...elemento.querySelectorAll('image')]
        return fotos.at((((-graus / 45) % 8) + 8) % 8)?.getAttribute('href')
      }, giro)
      return { sorteado, noAlto }
    }
    const antes = await cartao.innerText()
    await tocar(pagina, girar)
    await expect(girar).toHaveText('Ôôô')
    // Tocar de novo no meio do giro não começa outro.
    await girar.click({ force: true })
    const primeiro = await conferir(antes)
    await girar.focus()
    await pagina.keyboard.press('Enter')
    await expect(girar).toHaveText('Ôôô')
    const segundo = await conferir(primeiro.sorteado)
    // O cartão abre o produto sorteado, com a mesma foto da pétala.
    await pagina.getByRole('button', { name: 'Quero essa' }).click()
    const janela = pagina.getByRole('dialog', { name: segundo.sorteado })
    await expect(janela.locator('.produto-foto img')).toHaveAttribute('src', segundo.noAlto ?? '')
    await pagina.keyboard.press('Escape')
    await expect(janela).toBeHidden()
  },
}
