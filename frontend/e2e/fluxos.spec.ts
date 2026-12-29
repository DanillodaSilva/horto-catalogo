import type { Page } from '@playwright/test'
import type { LojaPublica, ProdutoPainel } from '../src/api/tipos'
import {
  ADMIN,
  criarHorto,
  enderecoDaLoja,
  expect,
  FOTO,
  type Horto,
  MATA,
  novaSenha,
  PAINEL,
  pedir,
  sorteio,
  test,
} from './apoio'

test.describe.configure({ timeout: 120_000 })

const naoEhCelular = (pagina: Page) => (pagina.viewportSize()?.width ?? 0) >= 768

/** Põe na lista pela página do produto. */
async function colocarNaLista(pagina: Page, nome: string, quantidade = 1) {
  await pagina.getByRole('link', { name: nome }).first().click()
  await expect(pagina.getByRole('heading', { level: 1, name: nome })).toBeVisible()
  for (let i = 1; i < quantidade; i++) await pagina.getByRole('button', { name: 'Mais' }).click()
  await pagina.getByRole('button', { name: 'Colocar na lista' }).click()
  // O aviso do produto anterior ainda pode estar saindo da tela.
  await expect(pagina.getByText('Está na sua lista').last()).toBeVisible()
}

async function semRolagemLateral(pagina: Page) {
  expect(
    await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)
}

/** Em centavos, o número grande acima do rótulo. */
async function valorVendido(pagina: Page) {
  const texto = await pagina
    .locator('dl > div')
    .filter({ hasText: 'em vendas' })
    .locator('dd')
    .innerText()
  return Number(texto.replace(/\D/g, ''))
}

async function pedidosDoPainel(horto: Horto) {
  return horto.painel.exigir<{ pedidos: { numero: number; itens: { nome: string }[] }[] }>(
    'GET',
    '/api/painel/pedidos?periodo=TUDO',
  )
}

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
  await gestao.getByRole('link', { name: 'Novo horto' }).click()
  await gestao.getByLabel('Nome do horto').fill(nome)
  await expect(gestao.getByLabel('Endereço do site')).toHaveValue(slug)
  await gestao.getByLabel('Cidade ou bairro').fill('Centro')
  await gestao.getByLabel('WhatsApp que recebe os pedidos').fill('(00) 90000-0077')
  await gestao.getByLabel('E-mail do login do horto').fill(email)
  await gestao.getByRole('radio', { name: 'Pétala' }).check()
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
  await expect(painel.getByRole('heading', { name: 'Meus produtos' })).toBeVisible()

  await painel.goto(`${PAINEL}/produtos/novo`)
  await painel.getByLabel('Nome', { exact: true }).fill('Orquídea branca')
  await painel.getByLabel('Preço em reais').fill('1.249,90')
  await painel.getByLabel('Categoria').selectOption({ label: 'Plantas' })
  await painel.getByLabel('Foto do produto').setInputFiles(FOTO)
  await expect(painel.getByText('Trocar foto')).toBeVisible()
  await painel.getByRole('button', { name: 'Salvar produto' }).click()
  await expect(painel.getByRole('link', { name: 'Editar Orquídea branca' })).toBeVisible()
  await semRolagemLateral(painel)

  await site.reload()
  await expect(site.getByRole('link', { name: 'Orquídea branca' })).toContainText('R$ 1.249,90')
  await expect(site.getByRole('button', { name: 'Plantas' })).toBeVisible()
  await expect
    .poll(() =>
      site
        .getByRole('img', { name: 'Orquídea branca' })
        .evaluate((foto: HTMLImageElement) => foto.naturalWidth),
    )
    .toBeGreaterThan(0)
  await semRolagemLateral(site)
})

test('2. pedido de dois itens chega ao wa.me e ao painel com o mesmo número', async ({
  horto,
  abrir,
  conversas,
}) => {
  const marca = sorteio()
  const peonias = `Peônias com eucalipto ${marca}`
  const vaso = `Vaso de barro ${marca}`
  await horto.criarProduto(peonias, 21_900)
  await horto.criarProduto(vaso, 3990, { categoria: 'VASOS' })

  const site = await abrir(horto.site)
  await colocarNaLista(site, peonias, 2)
  await site.getByRole('link', { name: 'Voltar à loja' }).click()
  await colocarNaLista(site, vaso)
  if (naoEhCelular(site)) {
    await site.getByRole('link', { name: 'Minha lista, 3 itens' }).click()
  } else {
    await site.getByRole('link', { name: 'Ver lista (3) R$ 477,90' }).click()
  }

  const loja = site.getByRole('group', { name: 'Para quando?' })
  const segunda = loja.getByRole('radio').nth(1)
  const data = await segunda.inputValue()
  const [ano, mes, dia] = data.split('-')
  await segunda.check()
  await site.getByRole('radio', { name: 'Receber em casa' }).check()
  await site.getByLabel('Mensagem do cartão (opcional)').fill('Parabéns "Zé" & Bia #1\nbeijo')
  await expect(site.locator('form').getByText('R$ 477,90')).toBeVisible()
  await semRolagemLateral(site)

  const envio = site.waitForRequest(
    (pedido) => pedido.method() === 'POST' && pedido.url().endsWith('/api/publico/pedidos'),
  )
  await site.getByRole('button', { name: 'Pedir pelo WhatsApp' }).click()
  const corpo = (await envio).postData() ?? ''
  expect(corpo).toContain('"totalVistoCentavos":47790')
  expect(corpo).not.toContain('Parab')
  await site.waitForURL('https://wa.me/**')

  const pedido = (await pedidosDoPainel(horto)).pedidos.find(({ itens }) =>
    itens.some(({ nome }) => nome === peonias),
  )
  const conversa = conversas.at(-1)
  expect(conversa?.pathname).toBe(`/${horto.whatsapp}`)
  expect(conversa?.searchParams.get('text')).toBe(
    [
      `Olá! Quero fazer este pedido na ${horto.nome}:`,
      '',
      `Pedido ${pedido?.numero}`,
      `2x ${peonias} - R$ 438,00`,
      `1x ${vaso} - R$ 39,90`,
      '',
      'Total: R$ 477,90 (entrega a combinar)',
      `Data: ${dia}/${mes}/${ano}`,
      'Entrega: vou mandar o endereço',
      'Cartão: "Parabéns "Zé" & Bia #1',
      'beijo"',
    ].join('\n'),
  )

  await site.goBack()
  await expect(site.getByRole('heading', { name: 'Pedido pronto' })).toBeVisible()
  await expect(site.getByRole('link', { name: 'Minha lista, 0 itens' })).toBeVisible()

  const painel = await abrir(`${PAINEL}/pedidos`, await horto.painel.guardar())
  const cartao = painel.getByRole('article', { name: `Pedido ${pedido?.numero}`, exact: true })
  await expect(cartao).toContainText(`2x ${peonias}`)
  await expect(cartao).toContainText(`Entrega, para ${dia}/${mes}/${ano}`)
  await expect(cartao).toContainText('R$ 477,90')
  await expect(cartao).toContainText('Enviado')
})

test('3. preço que muda no meio do caminho mostra os dois valores', async ({
  horto,
  abrir,
  conversas,
}) => {
  const nome = `Rosas ${sorteio()}`
  const produto = await horto.criarProduto(nome, 8900)
  const site = await abrir(horto.site)
  await colocarNaLista(site, nome)
  await site.getByRole('link', { name: 'Minha lista, 1 item' }).click()
  await expect(site.getByRole('heading', { name: 'Minha lista' })).toBeVisible()
  await site.waitForLoadState('networkidle')

  await horto.mudarPreco(produto, 9500)
  const recusa = site.waitForResponse('**/api/publico/pedidos')
  await site.getByRole('button', { name: 'Pedir pelo WhatsApp' }).click()
  expect((await recusa).status()).toBe(409)
  await expect(site.getByText('O preço mudou de R$ 89,00 para R$ 95,00.')).toBeVisible()
  const total = site.getByText('O total agora é R$ 95,00. Confira e toque de novo')
  await expect(total).toBeInViewport()
  expect(conversas).toHaveLength(0)
  const antes = await pedidosDoPainel(horto)
  expect(antes.pedidos.some(({ itens }) => itens.some((item) => item.nome === nome))).toBe(false)

  await site.getByRole('button', { name: 'Pedir pelo WhatsApp' }).click()
  await site.waitForURL('https://wa.me/**')
  expect(conversas[0]?.searchParams.get('text')).toContain(`1x ${nome} - R$ 95,00`)
})

test('4. "Em falta" no painel aparece para o cliente ao recarregar', async ({ horto, abrir }) => {
  const nome = `Tulipas ${sorteio()}`
  await horto.criarProduto(nome, 12_900)
  const site = await abrir(horto.site)
  await colocarNaLista(site, nome)

  const painel = await abrir(PAINEL, await horto.painel.guardar())
  const chave = painel.getByRole('switch', { name: `À venda: ${nome}` })
  await expect(chave).toBeChecked()
  const salvo = painel.waitForResponse((resposta) => resposta.url().endsWith('/venda'))
  await chave.click()
  await expect(chave).not.toBeChecked()
  expect((await salvo).status()).toBe(200)

  await site.reload()
  await expect(site.getByRole('button', { name: 'Em falta no momento' })).toBeDisabled()
  await site.goto(`${horto.site}/lista`)
  await expect(site.getByText(`${nome} está em falta e saiu da sua lista.`)).toBeVisible()
  await expect(site.getByRole('heading', { name: 'Sua lista está vazia' })).toBeVisible()
  await site.goto(horto.site)
  await expect(site.getByRole('link', { name: nome })).toContainText('Em falta')
})

/** O que dá para comparar entre a prévia, menor, e o site: textos na ordem, cores, letra e cantos. */
function retrato(pagina: Page, raiz: string) {
  return pagina.locator(raiz).evaluate((elemento) => {
    const estilo = (seletor: string) => {
      const alvo = elemento.querySelector(seletor)
      if (!alvo) return null
      const { color, backgroundColor, fontFamily, fontWeight, borderRadius } = getComputedStyle(alvo)
      return { color, backgroundColor, fontFamily, fontWeight, borderRadius }
    }
    const textos: string[] = []
    const passeio = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT)
    while (passeio.nextNode()) {
      const { parentElement, textContent } = passeio.currentNode
      const texto = textContent?.trim()
      // O link de pular só aparece com o teclado e não faz parte da prévia.
      const fora = '[role="status"], a[href="#conteudo"]'
      if (texto && !parentElement?.closest(fora)) textos.push(texto)
    }
    return {
      textos,
      topo: estilo('header'),
      frase: estilo('header ~ * .font-titulo.text-balance, main h1'),
      botao: estilo('section button'),
      cartao: estilo('ul li > *'),
      preco: estilo('ul li b'),
      rodape: estilo('footer'),
      fotos: elemento.querySelectorAll('img').length,
    }
  })
}

test('5. visual novo aparece igual na prévia e no site', async ({ admin, horto, abrir }) => {
  await horto.criarProduto(`Girassóis ${sorteio()}`, 9900)
  const frase = `Flores do dia ${sorteio()}`
  const editor = await abrir(`${ADMIN}/hortos/${horto.id}/visual`, await admin.guardar())
  const previa = editor.getByRole('region', { name: 'Prévia do site' })
  await editor.getByRole('radio', { name: 'Revista' }).check()
  await editor.getByRole('radio', { name: 'Sol' }).check()
  await editor.getByLabel('Letra dos títulos').selectOption({ label: 'Quicksand' })
  await editor.getByLabel('Cantos arredondados').fill('4')
  await editor.getByLabel('Frase de abertura').fill(frase)
  await editor.getByLabel('Sobre nós').fill('Um horto de teste.')
  // A prévia muda antes de salvar.
  await expect(previa.getByText(frase)).toBeVisible()
  await editor.getByRole('button', { name: 'Salvar visual' }).click()
  await expect(editor.getByText('Visual salvo')).toBeVisible()
  const naPrevia = await retrato(editor, '[aria-label="Prévia do site"]')
  await semRolagemLateral(editor)

  const site = await abrir(horto.site)
  await expect(site.getByRole('heading', { level: 1, name: frase })).toBeVisible()
  const noSite = await retrato(site, '#root')
  expect(noSite.frase?.fontFamily).toContain('Quicksand')
  expect(noSite.topo?.backgroundColor).toBe('rgb(248, 230, 174)')
  expect(noSite).toEqual(naPrevia)
  // Na revista, "Sobre nós" vem antes dos produtos.
  expect(noSite.textos.indexOf('Sobre nós')).toBeLessThan(noSite.textos.indexOf('Tudo'))
  await semRolagemLateral(site)
})

test('6. "Marcar vendido" soma no período, e "Não vendeu" tira', async ({
  browser,
  horto,
  abrir,
}) => {
  const produto = await horto.criarProduto(`Suculenta ${sorteio()}`, 4550)
  const pedido = await pedir(browser, horto, [{ produtoId: produto.id, quantidade: 3 }])
  const painel = await abrir(`${PAINEL}/pedidos`, await horto.painel.guardar())
  const cartao = painel.getByRole('article', { name: `Pedido ${pedido.numero}`, exact: true })
  await expect(cartao).toContainText('Enviado')
  const antes = await valorVendido(painel)

  await cartao.getByRole('button', { name: 'Marcar vendido' }).click()
  await expect.poll(() => valorVendido(painel)).toBe(antes + 13_650)
  await expect(cartao).toContainText('Vendido')
  await painel.getByRole('button', { name: '7 dias' }).click()
  await expect(cartao).toContainText('Vendido')
  expect(await valorVendido(painel)).toBe(antes + 13_650)

  await cartao.getByRole('button', { name: 'Não vendeu' }).click()
  await expect.poll(() => valorVendido(painel)).toBe(antes)
  await painel.reload()
  await expect(cartao).toContainText('Não vendeu')
  expect(await valorVendido(painel)).toBe(antes)
  await semRolagemLateral(painel)
})

test('7. horto pausado fecha o site e o painel, e volta inteiro', async ({
  browser,
  admin,
  abrir,
  conversas,
}) => {
  const horto = await criarHorto(browser, admin)
  const nome = `Orquídea ${sorteio()}`
  await horto.criarProduto(nome, 8500, { categoria: 'PLANTAS' })
  const site = await abrir(horto.site)
  await colocarNaLista(site, nome)
  await site.getByRole('link', { name: 'Minha lista, 1 item' }).click()
  await expect(site.getByRole('button', { name: 'Pedir pelo WhatsApp' })).toBeVisible()
  const painel = await abrir(PAINEL, await horto.painel.guardar())
  await expect(painel.getByRole('heading', { name: 'Meus produtos' })).toBeVisible()

  const gestao = await abrir(ADMIN, await admin.guardar())
  async function mudar(acao: 'Pausar' | 'Reativar') {
    const botao = gestao.getByRole('button', { name: `${acao}: ${horto.nome}` })
    await botao.click()
    await gestao.getByRole('alertdialog').getByRole('button', { name: acao }).click()
    await expect(gestao.getByRole('alertdialog')).toBeHidden()
  }
  await mudar('Pausar')

  // Quem já estava com a lista aberta não consegue pedir.
  await site.getByRole('button', { name: 'Pedir pelo WhatsApp' }).click()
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
  await painel.getByRole('link', { name: 'Pedidos' }).click()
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
  await expect(site.getByRole('link', { name: nome })).toBeVisible()
  await expect(site.getByRole('link', { name: 'Minha lista, 1 item' })).toBeVisible()
  // Sessão de antes da pausa não volta: é preciso entrar de novo.
  expect((await horto.painel.chamar('GET', '/api/acesso/eu')).status).toBe(401)
  await horto.painel.fechar()
})

test('8. dois hortos abertos no mesmo navegador não se misturam', async ({
  browser,
  admin,
  horto,
  abrir,
}) => {
  const outro = await criarHorto(browser, admin, { modelo: 'VITRINE', cores: MATA })
  const daqui = await horto.criarProduto(`Lírios ${sorteio()}`, 7000)
  const deLa = await outro.criarProduto(`Samambaia ${sorteio()}`, 5000, { categoria: 'PLANTAS' })

  const primeira = await abrir(horto.site)
  await colocarNaLista(primeira, daqui.nome, 2)
  const segunda = await primeira.context().newPage()
  await segunda.goto(outro.site)
  await expect(segunda.getByRole('link', { name: 'Minha lista, 0 itens' })).toBeVisible()
  await expect(segunda.getByText(daqui.nome)).toHaveCount(0)
  await colocarNaLista(segunda, deLa.nome)
  await segunda.goto(`${outro.site}/lista`)
  await expect(segunda.getByRole('button', { name: `Tirar ${deLa.nome}` })).toBeVisible()
  await expect(segunda.getByRole('listitem')).toHaveCount(1)
  await primeira.goto(`${horto.site}/lista`)
  await expect(primeira.getByRole('button', { name: `Tirar ${daqui.nome}` })).toBeVisible()
  await expect(primeira.getByRole('listitem')).toHaveCount(1)

  const cor = (pagina: Page) =>
    pagina.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--botao'))
  expect((await cor(segunda)).trim()).toBe(MATA.botao)
  expect((await cor(primeira)).trim()).not.toBe(MATA.botao)
  expect(await primeira.context().cookies()).toEqual([])

  // Produto de um horto no endereço do outro.
  await segunda.goto(`${outro.site}/p/${daqui.id}`)
  await expect(
    segunda.getByRole('heading', { name: 'Este produto não está mais no catálogo' }),
  ).toBeVisible()

  // Painel: cada sessão só enxerga o próprio horto.
  const painel = await abrir(PAINEL, await outro.painel.guardar())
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
