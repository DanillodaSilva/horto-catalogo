import type { Page } from '@playwright/test'
import { Api, expect, type Horto, PAINEL, pedirDeOutroIp, postarDeOutroIp, test } from './apoio'
import { abrirSacola, colocarNaSacola, preencher, semRolagemLateral } from './loja'

test.describe.configure({ timeout: 180_000 })

/** O painel consulta a cada 20 s: em até 25 o aviso precisa estar na tela. */
const ATE_AVISAR = { timeout: 25_000 }

const sino = (painel: Page, quantos: number) =>
  painel.getByRole('button', {
    name: `Avisos, ${quantos ? `${quantos} pedido${quantos > 1 ? 's' : ''} novo${quantos > 1 ? 's' : ''}` : 'nenhum pedido novo'}`,
    exact: true,
  })
const mensagem = (painel: Page) => painel.locator('.g-mensagem')

/** O horto é o mesmo de outros testes: começa com o sino zerado. */
async function verTudo(horto: Horto) {
  const { pedidos } = await horto.painel.exigir<{ pedidos: { id: number }[] }>(
    'GET',
    '/api/painel/pedidos/novos',
  )
  if (!pedidos.length) return
  await horto.painel.exigir('POST', '/api/painel/pedidos/vistos', { ids: pedidos.map(({ id }) => id) })
}

/** Quantas mensagens diferentes já apareceram, mesmo que tenham sumido. */
async function contarMensagens(painel: Page) {
  await painel.evaluate(() => {
    document.documentElement.dataset.mensagens = '0'
    new MutationObserver((mudancas) => {
      const chegou = mudancas.some(({ addedNodes }) =>
        [...addedNodes].some((no) => no instanceof HTMLElement && no.matches('.g-mensagem')),
      )
      if (!chegou) return
      const { dataset } = document.documentElement
      dataset.mensagens = String(Number(dataset.mensagens) + 1)
    }).observe(document.body, { childList: true, subtree: true })
  })
  return () => painel.evaluate(() => Number(document.documentElement.dataset.mensagens))
}

test('D e E. a compra avisa o painel aberto em Produtos, e "Ver pedido" zera o sino', async ({
  browser,
  horto,
  abrir,
  problemas,
}) => {
  await verTudo(horto)
  const painel = await abrir(`${PAINEL}/produtos`, await horto.painel.guardar())
  await expect(sino(painel, 0)).toBeVisible()
  await expect(painel).toHaveTitle(`Produtos | ${horto.nome}`)
  const mensagens = await contarMensagens(painel)

  const site = await abrir(horto.site)
  await site.route('**/api/publico/pedidos', postarDeOutroIp)
  await colocarNaSacola(site, 'Tulipas', 2)
  await abrirSacola(site)
  await preencher(site)
  await site.getByRole('button', { name: 'Enviar no WhatsApp' }).click()
  await expect(site.locator('dialog.cena')).toBeVisible()

  // D. Sem tocar em nada no painel.
  await expect(mensagem(painel)).toBeVisible(ATE_AVISAR)
  await expect(mensagem(painel)).toContainText('Pedido novo')
  await expect(mensagem(painel)).toContainText('Tulipas')
  await expect(mensagem(painel)).toContainText('R$ 218,00')
  await expect(sino(painel, 1)).toBeVisible()
  await expect(painel).toHaveTitle(`(1) Produtos | ${horto.nome}`)
  expect(new URL(painel.url()).pathname).toBe('/produtos')
  await semRolagemLateral(painel)

  // A lista do sino, sem nada de quem comprou. Abrir não marca.
  await sino(painel, 1).click()
  const lista = painel.getByRole('dialog', { name: 'Pedidos novos' })
  await expect(lista.getByRole('listitem')).toHaveCount(1)
  await expect(lista.getByRole('listitem')).toContainText(/Tulipas\s*R\$\s218,00\s*Entrega .* de manhã · (agora mesmo|há 1 minuto)/)
  await expect(lista).toContainText('Deixe o painel aberto para receber avisos.')
  await expect(lista).not.toContainText(/Compradora|90000/)
  await painel.keyboard.press('Escape')
  await expect(lista).toBeHidden()
  await expect(sino(painel, 1)).toBeFocused()
  // Abrir a lista fechou a mensagem: ela não volta para o mesmo pedido.
  expect(await mensagens()).toBe(1)

  // E. Leva até o cartão, com destaque, e o sino zera.
  await sino(painel, 1).click()
  await lista.getByRole('listitem').getByRole('button').click()
  await painel.waitForURL(`${PAINEL}/`)
  const destacado = painel.locator('.g-pedido').filter({ has: painel.locator('.g-destaque') })
  await expect(destacado).toContainText('2x Tulipas')
  await expect(destacado).toBeInViewport({ ratio: 0.5 })
  await expect(destacado.getByRole('heading')).toBeFocused()
  await expect(painel.locator('.g-destaque')).toHaveCount(0)
  await expect(sino(painel, 0)).toBeVisible()
  await expect(painel).toHaveTitle(`Pedidos | ${horto.nome}`)
  await expect(painel.getByText('Se a mensagem não chegou no seu WhatsApp, ele pode não ter enviado.')).toBeVisible()
  expect(await mensagens()).toBe(1)

  // Em outro navegador, com outra entrada, já está visto.
  const outra = await Api.abrir(browser, PAINEL)
  await outra.entrar(horto.email, horto.senha)
  const segundo = await abrir(PAINEL, await outra.guardar())
  await outra.fechar()
  await expect(segundo.getByRole('article').filter({ hasText: '2x Tulipas' }).first()).toBeVisible()
  await expect(sino(segundo, 0)).toBeVisible()
  await expect(segundo.locator('.g-marca')).toHaveCount(0)
  expect(problemas).toEqual([])
})

test('E. "Ver pedido" na mensagem leva ao pedido', async ({ horto, abrir }) => {
  await verTudo(horto)
  const painel = await abrir(`${PAINEL}/conta`, await horto.painel.guardar())
  await expect(sino(painel, 0)).toBeVisible()
  await pedirDeOutroIp(horto, 'Girassóis')
  await mensagem(painel).getByRole('button', { name: 'Ver pedido' }).click(ATE_AVISAR)
  await painel.waitForURL(`${PAINEL}/`)
  await expect(painel.locator('.g-pedido').filter({ has: painel.locator('.g-destaque') })).toContainText('Girassóis')
  await expect(mensagem(painel)).toHaveCount(0)
  await expect(sino(painel, 0)).toBeVisible()
})

test('F. sem internet, a faixa aparece e some, e o pedido desse tempo é avisado uma vez', async ({
  horto,
  abrir,
}) => {
  await verTudo(horto)
  const painel = await abrir(`${PAINEL}/produtos`, await horto.painel.guardar())
  await expect(sino(painel, 0)).toBeVisible()
  const mensagens = await contarMensagens(painel)
  const faixa = painel.getByText('Sem internet. Confira a conexão.')

  await painel.context().setOffline(true)
  await expect(faixa).toBeVisible()
  await pedirDeOutroIp(horto, 'Dálias rosa')
  await painel.context().setOffline(false)
  await expect(faixa).toBeHidden()
  await expect(mensagem(painel)).toContainText('Dálias rosa', ATE_AVISAR)
  await expect(sino(painel, 1)).toBeVisible()

  // Mais uma consulta, com o mesmo pedido ainda por ver: calada.
  await painel.waitForResponse('**/api/painel/pedidos/novos', ATE_AVISAR)
  await expect(mensagem(painel)).toHaveCount(0)
  expect(await mensagens()).toBe(1)
})

test('F. com o servidor falhando, a faixa entra na terceira falha e some quando ele volta', async ({
  horto,
  abrir,
}) => {
  await verTudo(horto)
  const painel = await abrir(`${PAINEL}/produtos`, await horto.painel.guardar())
  await expect(sino(painel, 0)).toBeVisible()
  const mensagens = await contarMensagens(painel)
  const faixa = painel.getByText('Os pedidos pararam de atualizar. Tentando de novo.')
  await painel.route('**/api/painel/pedidos/novos', (rota) => rota.fulfill({ status: 503, body: '' }))
  /** Voltar para a aba consulta na hora: não é preciso esperar os 20 s. */
  const voltarParaAAba = async () => {
    const resposta = painel.waitForResponse('**/api/painel/pedidos/novos')
    await painel.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
    await (await resposta).finished()
  }
  await voltarParaAAba()
  await voltarParaAAba()
  await expect(faixa).toHaveCount(0)
  await voltarParaAAba()
  await expect(faixa).toBeVisible()
  await pedirDeOutroIp(horto, 'Lírio aceso')
  await painel.unroute('**/api/painel/pedidos/novos')
  await voltarParaAAba()
  await expect(faixa).toHaveCount(0)
  await expect(mensagem(painel)).toContainText('Lírio aceso')
  expect(await mensagens()).toBe(1)
})

test('pedido por ver ao abrir o painel só aparece no sino, e "Marcar todos" zera', async ({ horto, abrir }) => {
  await verTudo(horto)
  await pedirDeOutroIp(horto, 'Tulipas')
  await pedirDeOutroIp(horto, 'Girassóis')
  const painel = await abrir(`${PAINEL}/produtos`, await horto.painel.guardar())
  const mensagens = await contarMensagens(painel)
  await expect(sino(painel, 2)).toBeVisible()
  await painel.waitForResponse('**/api/painel/pedidos/novos', ATE_AVISAR)
  expect(await mensagens()).toBe(0)
  await sino(painel, 2).click()
  const marcou = painel.waitForResponse('**/api/painel/pedidos/vistos')
  await painel.getByRole('button', { name: 'Marcar todos como vistos' }).click()
  expect((await marcou).status()).toBe(204)
  await expect(painel.getByText('Nenhum pedido novo.')).toBeVisible()
  await painel.reload()
  await expect(sino(painel, 0)).toBeVisible()
})
