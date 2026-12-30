import type { Page } from '@playwright/test'
import type { LojaPublica, ProdutoPainel } from '../src/api/tipos'
import { ESTILOS } from '../src/tema/estilos'
import { ADMIN, criarHorto, enderecoDaLoja, expect, FOTO, novaSenha, PAINEL, sorteio, test } from './apoio'
import { abrirSacola, colocarNaSacola, naSacola, preencher, semRolagemLateral } from './loja'

test.describe.configure({ timeout: 120_000 })

test('1. do horto novo ao primeiro produto no site', async ({ admin, abrir }) => {
  const marca = sorteio()
  const nome = `Teste Acácias ${marca}`
  const slug = `testeacacias${marca}`
  const email = `dono-${marca}@exemplo.com`

  const gestao = await abrir(ADMIN, await admin.guardar())
  // Guarda a cópia na página, sem mexer na área de transferência de quem roda o teste.
  await gestao.evaluate(() => {
    navigator.clipboard.writeText = (texto) => {
      document.documentElement.dataset.copiado = texto
      return Promise.resolve()
    }
  })
  await gestao.getByRole('link', { name: 'Criar horto' }).click()
  await gestao.getByLabel('Nome do horto').fill(nome)
  await expect(gestao.getByLabel('Endereço do site')).toHaveValue(slug)
  await gestao.getByLabel('Cidade ou bairro').fill('Centro')
  await gestao.getByLabel('WhatsApp que recebe os pedidos').fill('(00) 90000-0077')
  await gestao.getByLabel('E-mail do login do horto').fill(email)
  await gestao.locator('.g-estilos label').filter({ hasText: ESTILOS.PETALA.nome }).click()
  await gestao.getByRole('button', { name: 'Criar horto' }).click()
  await expect(gestao.getByRole('heading', { name: `${nome} está criado` })).toBeVisible()
  await gestao.getByRole('button', { name: 'Copiar acesso' }).click()
  await expect(gestao.getByText('Acesso copiado')).toBeVisible()
  const acesso = (await gestao.locator('html').getAttribute('data-copiado')) ?? ''
  expect(acesso.includes(`Login: ${email}`)).toBe(true)
  expect(acesso.includes(`Link da loja: ${enderecoDaLoja(slug)}`)).toBe(true)
  const provisoria = /^Senha provisória: (\S+)$/m.exec(acesso)?.[1] ?? ''
  expect(/^[1-9A-Za-z]{16}$/.test(provisoria) && !/[0O1l]/.test(provisoria)).toBe(true)
  await gestao.reload()
  await expect(gestao.getByText('A senha não aparece de novo.')).toBeVisible()
  expect((await gestao.locator('body').innerText()).includes(provisoria)).toBe(false)

  const site = await abrir(enderecoDaLoja(slug))
  await expect(site.getByText('Esta loja está preparando o catálogo. Volte em breve.')).toBeVisible()

  const painel = await abrir(PAINEL)
  await painel.getByLabel('E-mail').fill(email)
  await painel.getByLabel('Senha', { exact: true }).fill(provisoria)
  await painel.getByRole('button', { name: 'Entrar' }).click()
  await expect(painel.getByRole('heading', { name: 'Crie a sua senha' })).toBeVisible()
  // Sem trocar a senha, nenhuma outra tela abre.
  await painel.goto(`${PAINEL}/pedidos`)
  await expect(painel.getByRole('heading', { name: 'Crie a sua senha' })).toBeVisible()
  const senha = novaSenha()
  await painel.getByLabel('Senha provisória', { exact: true }).fill(provisoria)
  await painel.getByLabel('Nova senha', { exact: true }).fill(senha)
  await painel.getByLabel('Repita a nova senha', { exact: true }).fill(senha)
  await painel.getByRole('button', { name: 'Salvar e entrar' }).click()
  await expect(painel.getByText('Nenhum pedido esperando')).toBeVisible()

  await painel.goto(`${PAINEL}/produtos/novo`)
  await painel.getByLabel('Nome', { exact: true }).fill('Orquídea branca')
  await painel.getByLabel('Preço em reais').fill('1.249,90')
  await painel.getByLabel('Categoria').selectOption({ label: 'Plantas' })
  await painel.getByLabel('Minha mãe').check()
  await painel.getByLabel('Foto do produto').setInputFiles(FOTO)
  await expect(painel.getByText('Trocar foto')).toBeVisible()
  await painel.getByRole('button', { name: 'Salvar produto' }).click()
  await expect(painel.getByRole('link', { name: 'Editar Orquídea branca' })).toBeVisible()
  await semRolagemLateral(painel)

  await site.reload()
  const cartao = site.locator('.cartao').filter({ hasText: 'Orquídea branca' })
  await expect(cartao).toContainText('R$ 1.249,90')
  // Uma ocasião só não faz seletor: entram os mais novos.
  await expect(site.getByRole('heading', { name: 'Acabaram de chegar' })).toBeVisible()
  await cartao.scrollIntoViewIfNeeded()
  await expect
    .poll(() => cartao.locator('img').evaluate((foto: HTMLImageElement) => foto.naturalWidth))
    .toBeGreaterThan(0)
  await semRolagemLateral(site)
})

test('2. horto pausado fecha o site e o painel, e volta inteiro', async ({
  browser,
  admin,
  abrir,
  conversas,
}) => {
  const horto = await criarHorto(browser, admin)
  const nome = `Orquídea ${sorteio()}`
  await horto.criarProduto(nome, 8500, { categoria: 'PLANTAS' })
  const site = await abrir(horto.site)
  await colocarNaSacola(site, nome)
  await abrirSacola(site)
  await preencher(site)
  const painel = await abrir(PAINEL, await horto.painel.guardar())
  await expect(painel.getByText('Nenhum pedido esperando')).toBeVisible()

  const gestao = await abrir(ADMIN, await admin.guardar())
  async function mudar(acao: 'Pausar' | 'Reativar') {
    const botao = gestao.getByRole('button', { name: `${acao}: ${horto.nome}` })
    await botao.click()
    await gestao.getByRole('alertdialog').getByRole('button', { name: acao }).click()
    await expect(gestao.getByRole('alertdialog')).toBeHidden()
  }
  await mudar('Pausar')

  // Quem já estava com a sacola aberta não consegue pedir.
  await site.getByRole('button', { name: 'Enviar no WhatsApp' }).click()
  const aviso = 'Loja temporariamente indisponível por questões internas'
  await expect(site.getByRole('heading', { name: aviso })).toBeVisible()
  expect(conversas).toHaveLength(0)
  const resposta = site.waitForResponse('**/api/publico/loja')
  await site.goto(horto.site)
  expect((await resposta).status()).toBe(503)
  await expect(site.getByRole('heading', { name: aviso })).toBeVisible()
  await expect(site.locator('body')).not.toContainText(horto.nome)

  // A sessão aberta cai no primeiro toque.
  const suspenso = 'O acesso desta loja está suspenso. Fale com o suporte.'
  await painel.getByRole('link', { name: 'Produtos' }).first().click()
  await expect(painel.getByText(suspenso)).toBeVisible()
  await painel.getByRole('button', { name: 'Voltar' }).click()
  await painel.getByLabel('E-mail').fill(horto.email)
  await painel.getByLabel('Senha', { exact: true }).fill('senha-errada-de-teste')
  await painel.getByRole('button', { name: 'Entrar' }).click()
  await expect(painel.getByText('E-mail ou senha incorretos.')).toBeVisible()
  await painel.getByLabel('Senha', { exact: true }).fill(horto.senha)
  await painel.getByRole('button', { name: 'Entrar' }).click()
  await expect(painel.getByText(suspenso)).toBeVisible()

  await mudar('Reativar')
  await site.reload()
  await expect(site.locator('.cartao h3').getByRole('button', { name: nome })).toBeVisible()
  await naSacola(site, 1)
  // Sessão de antes da pausa não volta: é preciso entrar de novo.
  expect((await horto.painel.chamar('GET', '/api/acesso/eu')).status).toBe(401)
  await horto.painel.fechar()
})

test('3. dois hortos abertos no mesmo navegador não se misturam', async ({
  browser,
  admin,
  horto,
  abrir,
}) => {
  const outro = await criarHorto(browser, admin, { modelo: 'MATA' })
  await horto.vestir(admin, 'PETALA')
  const daqui = await horto.criarProduto(`Lírios ${sorteio()}`, 7000)
  const deLa = await outro.criarProduto(`Samambaia ${sorteio()}`, 5000, { categoria: 'PLANTAS' })

  const primeira = await abrir(horto.site)
  await colocarNaSacola(primeira, daqui.nome, 2)
  await primeira.getByRole('button', { name: `Favoritar ${daqui.nome}` }).click()
  const segunda = await primeira.context().newPage()
  await segunda.goto(outro.site)
  await naSacola(segunda, 0)
  await expect(segunda.getByRole('button', { name: 'Favoritas, 0' })).toBeVisible()
  await expect(segunda.getByText(daqui.nome)).toHaveCount(0)
  await colocarNaSacola(segunda, deLa.nome)
  for (const [pagina, site, nome, unidades] of [
    [segunda, outro.site, deLa.nome, 1],
    [primeira, horto.site, daqui.nome, 2],
  ] as const) {
    await pagina.goto(`${site}/lista`)
    const linhas = pagina.locator('.sacola-itens > li')
    await expect(linhas).toHaveCount(1)
    await expect(linhas).toContainText(nome)
    await naSacola(pagina, unidades)
  }

  const cor = (pagina: Page) =>
    pagina.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--botao'))
  expect((await cor(segunda)).trim()).toBe(ESTILOS.MATA.cores.botao)
  expect((await cor(primeira)).trim()).not.toBe(ESTILOS.MATA.cores.botao)
  expect(await primeira.context().cookies()).toEqual([])

  // Produto de um horto no endereço do outro.
  await segunda.goto(`${outro.site}/p/${daqui.id}`)
  await expect(segunda.getByText('Este produto não está mais no catálogo.')).toBeVisible()
  await segunda.waitForURL(`${outro.site}/`)

  // Painel: cada sessão só enxerga o próprio horto.
  const painel = await abrir(`${PAINEL}/produtos`, await outro.painel.guardar())
  await expect(painel.getByRole('link', { name: `Editar ${deLa.nome}` })).toBeVisible()
  await expect(painel.getByText(daqui.nome)).toHaveCount(0)
  const { nome, categoria, precoCentavos, versao } = daqui satisfies ProdutoPainel
  const invasao = await outro.painel.chamar('PUT', `/api/painel/produtos/${daqui.id}`, {
    nome,
    categoria,
    precoCentavos: precoCentavos + 1,
    descricao: null,
    tamanho: null,
    cuidados: null,
    fotoId: null,
    ocasioes: [],
    luz: [],
    cor: null,
    versao,
  })
  expect(invasao.status).toBe(404)
  const site = await primeira.evaluate(async () => {
    const resposta = await fetch('/api/publico/loja')
    return (await resposta.json()) as LojaPublica
  })
  expect(site.produtos.find(({ id }) => id === daqui.id)?.precoCentavos).toBe(precoCentavos)
  await outro.painel.fechar()
})
