import type { Page } from '@playwright/test'
import type { PedidoCriado } from '../src/api/tipos'
import { ESTILOS } from '../src/tema/estilos'
import {
  ADMIN,
  enderecoDaLoja,
  expect,
  type Horto,
  MODELOS,
  PAINEL,
  pedir,
  sorteio,
  test,
} from './apoio'
import {
  abrirSacola,
  colocarNaSacola,
  fimDaMensagem,
  IDEIA_PROPRIA,
  nadaGuardado,
  naSacola,
  preencher,
  sacola,
  semRolagemLateral,
  tocar,
  vigiarRede,
} from './loja'

test.describe.configure({ timeout: 180_000 })

// O servidor aceita 20 pedidos por IP a cada 10 minutos: a suíte inteira fica em 9 por tamanho de tela.
// Os testes de aviso (avisos.spec.ts) compram de outro endereço e não entram nesta conta.

interface PedidoDoPainel extends PedidoCriado {
  status: string
}
async function pedidosDe(horto: Horto) {
  const { pedidos } = await horto.painel.exigir<{ pedidos: PedidoDoPainel[] }>(
    'GET',
    '/api/painel/pedidos?periodo=TUDO',
  )
  return pedidos
}

/** Em centavos, o "Vendido em dezembro". */
async function vendidoNoMes(painel: Page) {
  const texto = await painel.locator('.g-total-valor .sr-only').innerText()
  return Number(texto.replace(/\D/g, ''))
}

/** Toca em "Enviar no WhatsApp" e devolve a mensagem que chegaria lá. */
async function conversar(site: Page, conversas: URL[]) {
  await expect(site.locator('dialog.cena')).toBeVisible()
  const outra = site.waitForEvent('popup')
  await site.getByRole('link', { name: 'Abrir o WhatsApp' }).click()
  await (await outra).waitForLoadState()
  await (await outra).close()
  const conversa = conversas.at(-1)
  return { para: conversa?.pathname, texto: conversa?.searchParams.get('text') }
}

for (const modelo of MODELOS) {
  const comAssinatura = modelo === 'PETALA'
  test(`A${comAssinatura ? ' e B' : ''}. ${modelo}: da ideia própria ao WhatsApp${comAssinatura ? ', com assinatura no painel' : ''}`, async ({
    admin,
    horto,
    abrir,
    conversas,
    problemas,
  }) => {
    await horto.vestir(admin, modelo)
    const site = await abrir(horto.site)
    const rede = vigiarRede(site)
    await expect(site.locator('.loja')).toHaveAttribute('data-estilo', modelo.toLowerCase())
    await expect(site.locator('.abertura')).toHaveCount(0)
    await semRolagemLateral(site)

    await IDEIA_PROPRIA[modelo](site)

    const tulipas = site.getByRole('button', { name: 'Favoritar Tulipas', exact: true })
    await tocar(site, tulipas)
    await expect(tulipas).toHaveAttribute('aria-pressed', 'true')
    await site.getByRole('button', { name: 'Favoritas, 1' }).click()
    await expect(site.getByRole('dialog', { name: 'Suas favoritas' })).toContainText('Tulipas')
    await site.keyboard.press('Escape')

    await tocar(site, site.getByRole('button', { name: 'Colocar Tulipas na sacola' }))
    await naSacola(site, 1)
    await colocarNaSacola(site, 'Lírio aceso', 2)
    await naSacola(site, 3)
    if (comAssinatura) {
      await site.getByText('Toda semana').click()
      await expect(site.locator('.clube-total strong')).toHaveText('R$ 428,40')
      await site.getByRole('button', { name: 'Assinar' }).click()
      await naSacola(site, 4)
    }

    // Metade dos estilos recebe em casa, com outra pessoa; a outra metade retira.
    const entrega = MODELOS.indexOf(modelo) % 2 === 0
    const total = comAssinatura ? 73_540 : 30_700
    const escrito = comAssinatura ? 'R$ 735,40' : 'R$ 307,00'
    const janela = await abrirSacola(site)
    await expect(janela.locator('.soma')).toContainText(escrito)
    await semRolagemLateral(site)
    const dia = await preencher(site, { entrega, outraPessoa: entrega })
    await nadaGuardado(site)

    const envio = site.waitForRequest((pedido) => pedido.method() === 'POST')
    await site.getByRole('button', { name: 'Enviar no WhatsApp' }).click()
    const corpo = (await envio).postDataJSON() as Record<string, unknown>
    expect(Object.keys(corpo).sort()).toEqual([
      'chave',
      'clube',
      'dataDesejada',
      'itens',
      'modalidade',
      'periodo',
      'totalVistoCentavos',
    ])
    expect(corpo.totalVistoCentavos).toBe(total)

    const { para, texto } = await conversar(site, conversas)
    const [pedido] = await pedidosDe(horto)
    expect(para).toBe(`/${horto.whatsapp}`)
    expect(texto).toBe(
      [
        `Pedido ${pedido?.numero} - ${horto.nome}`,
        'Olá! Quero fazer este pedido:',
        '',
        '1x Tulipas - R$ 109,00',
        '2x Lírio aceso - R$ 198,00',
        ...(comAssinatura
          ? ['Assinatura Média, toda semana (4 entregas por mês) - R$ 428,40 por mês']
          : []),
        `Total: ${escrito}${entrega ? ' + entrega' : ''}`,
        ...fimDaMensagem({ entrega, outraPessoa: entrega, dia }),
      ].join('\n'),
    )
    await nadaGuardado(site)

    // Quem volta encontra a loja, a sacola vazia e nenhum dado seu.
    await site.getByRole('button', { name: 'Voltar à loja' }).click()
    await expect(site.locator('dialog.cena')).toHaveCount(0)
    await naSacola(site, 0)
    await expect(site.getByRole('button', { name: 'Favoritas, 1' })).toBeVisible()
    await nadaGuardado(site)
    expect(rede.achados).toEqual([])
    expect(rede.pedidos).toHaveLength(1)
    expect(problemas).toEqual([])

    if (!comAssinatura) return
    const painel = await abrir(PAINEL, await horto.painel.guardar())
    const cartao = painel.getByRole('article', { name: '1x Tulipas e 2x Lírio aceso' }).first()
    await expect(cartao).toContainText('Assinatura média, toda semana')
    await expect(cartao).toContainText('R$ 735,40')
    await expect(cartao).toContainText('Entregar, manhã')
    await painel.goto(`${PAINEL}/assinaturas`)
    await expect(
      painel.getByRole('region', { name: 'Pedidos com assinatura' }),
    ).toContainText(`Pedido ${pedido?.numero}`)
    expect(problemas).toEqual([])
  })
}

test('C e D. preço muda, a internet cai duas vezes, e sai um pedido só', async ({
  admin,
  horto,
  abrir,
  conversas,
}) => {
  await horto.vestir(admin, 'CORES')
  const nome = `Rosas ${sorteio()}`
  const produto = await horto.criarProduto(nome, 8900)
  const site = await abrir(horto.site)
  await colocarNaSacola(site, nome)
  await abrirSacola(site)
  await preencher(site)
  // A busca que a sacola faz ao abrir já terminou: o preço novo só chega pelo 409.
  await site.waitForLoadState('networkidle')

  // C. Nada se perde: os dois valores aparecem, e os dados continuam no formulário.
  await horto.mudarPreco(produto, 9500)
  const recusa = site.waitForResponse('**/api/publico/pedidos')
  await site.getByRole('button', { name: 'Enviar no WhatsApp' }).click()
  expect((await recusa).status()).toBe(409)
  await expect(site.getByText('O preço mudou de R$ 89,00 para R$ 95,00.')).toBeVisible()
  await expect(
    site.getByText('O total agora é R$ 95,00. Confira e envie de novo.'),
  ).toBeInViewport()
  expect((await pedidosDe(horto)).some(({ itens }) => itens[0]?.nome === nome)).toBe(false)
  await site.getByRole('button', { name: 'Preencher entrega' }).click()
  await expect(site.getByLabel('Rua')).toHaveValue('Travessa Inventada')
  await expect(site.getByLabel('Manhã')).toBeChecked()
  await site.getByRole('button', { name: 'Conferir pedido' }).click()
  await expect(site.locator('.mensagem')).toContainText(`1x ${nome} - R$ 95,00`)

  // D. Sem internet.
  await site.context().setOffline(true)
  await site.getByRole('button', { name: 'Enviar no WhatsApp' }).click()
  const falha = site.getByRole('alert')
  await expect(falha).toHaveText('Sem internet. Seus dados continuam aqui.')
  await site.context().setOffline(false)
  await naSacola(site, 1)

  // O servidor grava, mas a resposta se perde no caminho.
  await site.route(
    '**/api/publico/pedidos',
    async (rota) => {
      // Fora do navegador, o sistema não acha "algo.localhost": vai pelo IP, com o Host certo.
      const { host, href } = new URL(rota.request().url())
      const gravou = await rota.fetch({
        url: href.replace(host, '127.0.0.1:8091'),
        headers: { ...(await rota.request().allHeaders()), host },
      })
      expect(gravou.status()).toBe(201)
      await rota.abort('internetdisconnected')
    },
    { times: 1 },
  )
  await site.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(falha).toHaveText('Sem internet. Seus dados continuam aqui.')
  await expect(site.getByRole('button', { name: 'Tentar de novo' })).toBeEnabled()
  const repetida = site.waitForResponse('**/api/publico/pedidos')
  await site.getByRole('button', { name: 'Tentar de novo' }).click()
  expect((await repetida).status()).toBe(200)

  const { texto } = await conversar(site, conversas)
  const feitos = (await pedidosDe(horto)).filter(({ itens }) => itens[0]?.nome === nome)
  expect(feitos).toHaveLength(1)
  expect(texto).toContain(`Pedido ${feitos[0]?.numero} - `)
  expect(texto).toContain(`1x ${nome} - R$ 95,00`)
})

test('E. administração cria um horto em cada estilo e a loja nasce com ele', async ({
  admin,
  abrir,
  problemas,
}) => {
  const gestao = await abrir(ADMIN, await admin.guardar())
  const loja = await abrir('about:blank')
  for (const modelo of MODELOS) {
    const marca = sorteio()
    const nome = `Teste ${modelo.toLowerCase()} ${marca}`
    await gestao.goto(`${ADMIN}/hortos/novo`)
    await gestao.locator('.g-estilos label').filter({ hasText: ESTILOS[modelo].nome }).click()
    await gestao.getByLabel('Nome do horto').fill(nome)
    await gestao.getByLabel('Cidade ou bairro').fill('Centro')
    await gestao.getByLabel('WhatsApp que recebe os pedidos').fill('(00) 90000-0077')
    await gestao.getByLabel('E-mail do login do horto').fill(`dono-${marca}@exemplo.com`)
    await gestao.getByRole('button', { name: 'Criar horto' }).click()
    await expect(gestao.getByRole('heading', { name: `${nome} está criado` })).toBeVisible()

    // Sem produto nenhum: nenhuma seção vazia, nenhum erro.
    await loja.goto(enderecoDaLoja(`teste${modelo.toLowerCase()}${marca}`))
    await expect(loja.locator('.loja')).toHaveAttribute('data-estilo', modelo.toLowerCase())
    await expect(
      loja.getByText('Esta loja está preparando o catálogo. Volte em breve.'),
    ).toBeVisible()
    const botao = await loja.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--botao').trim(),
    )
    expect(botao).toBe(ESTILOS[modelo].cores.botao)
    await expect(loja.locator('main section:empty, main ul:empty')).toHaveCount(0)
    await expect(loja.locator('.topo nav a:visible[href="#assinatura"]')).toHaveCount(0)
    await semRolagemLateral(loja)
  }
  expect(problemas).toEqual([])
})

test('E. trocar o estilo muda a prévia na hora e a loja ao salvar', async ({
  admin,
  horto,
  abrir,
  problemas,
}) => {
  await horto.vestir(admin, 'PETALA')
  const editor = await abrir(`${ADMIN}/hortos/${horto.id}/visual`, await admin.guardar())
  const site = await abrir(horto.site)
  const previa = editor.frameLocator('iframe[title="Prévia da loja"]')
  await expect(previa.locator('.loja')).toHaveAttribute('data-estilo', 'petala')

  for (const modelo of [...MODELOS.slice(1), MODELOS[0]]) {
    if (!modelo) continue
    const { nome, cores, letra } = ESTILOS[modelo]
    const frase = `Flores ${sorteio()}`
    await editor.locator('.g-estilos label').filter({ hasText: nome }).click()
    await editor.getByRole('alertdialog').getByRole('button', { name: 'Usar as do estilo' }).click()
    await editor.getByLabel('Frase da abertura').fill(frase)
    // Antes de salvar, só a prévia muda.
    await expect(previa.locator('.loja')).toHaveAttribute('data-estilo', modelo.toLowerCase())
    if (modelo !== 'NOITE') await expect(previa.locator('h1')).toHaveText(frase)
    const naPrevia = await retrato(previa.locator('.loja').page(), true)
    expect(naPrevia.botao).toBe(cores.botao)
    expect(naPrevia.fotos).toBeGreaterThan(3)
    await editor.getByRole('button', { name: 'Salvar visual' }).click()
    await expect(editor.getByText('Visual salvo').last()).toBeVisible()
    await expect(editor.getByRole('button', { name: 'Salvar visual' })).toBeDisabled()

    await site.reload()
    await expect(site.locator('.loja')).toHaveAttribute('data-estilo', modelo.toLowerCase())
    await expect(site.locator('.abertura')).toHaveCount(0)
    const naLoja = await retrato(site, false)
    expect({ ...naLoja, fotos: 0 }).toEqual({ ...naPrevia, fotos: 0 })
    expect(letra).toBeTruthy()
  }
  await semRolagemLateral(editor)
  expect(problemas).toEqual([])
})

/** O que não depende do tamanho da tela, na prévia ou na loja. */
async function retrato(pagina: Page, naPrevia: boolean) {
  return pagina.evaluate((dentro) => {
    const documento = dentro ? document.querySelector('iframe')?.contentDocument : document
    if (!documento) throw new Error('Sem prévia.')
    const janela = documento.defaultView ?? window
    const estilo = (seletor: string) => {
      const alvo = documento.querySelector(seletor)
      if (!alvo) return null
      const { color, backgroundColor, fontFamily, fontWeight } = janela.getComputedStyle(alvo)
      return { color, backgroundColor, fontFamily, fontWeight }
    }
    return {
      botao: janela.getComputedStyle(documento.documentElement).getPropertyValue('--botao').trim(),
      fundo: estilo('.loja')?.backgroundColor,
      titulo: estilo('h1'),
      rodape: estilo('footer'),
      secoes: [...documento.querySelectorAll('main > section[id]')]
        .map(({ id }) => id)
        // A administração não recebe a assinatura.
        .filter((id) => id !== 'assinatura'),
      fotos: documento.querySelectorAll('img, image').length,
    }
  }, naPrevia)
}

test('F. horto edita preço, marca em falta, vende e desfaz', async ({
  browser,
  admin,
  horto,
  abrir,
}) => {
  await horto.vestir(admin, 'RODA')
  const nome = `Copos-de-leite ${sorteio()}`
  const produto = await horto.criarProduto(nome, 12_900)
  const site = await abrir(horto.site)
  await colocarNaSacola(site, nome)
  await naSacola(site, 1)

  const painel = await abrir(`${PAINEL}/produtos`, await horto.painel.guardar())
  const preco = painel.getByLabel(`Preço de ${nome}, em reais`)
  await preco.fill('135,5')
  await preco.press('Escape')
  await expect(preco).toHaveValue('129,00')
  await preco.fill('89.90')
  await preco.press('Enter')
  await expect(painel.getByRole('alert')).toHaveText('Escreva um preço maior que zero.')
  await preco.fill('135,50')
  await preco.press('Enter')
  await expect(painel.getByText(`${nome}: R$ 135,50`)).toBeVisible()
  const falta = painel.getByRole('button', { name: `Marcar em falta: ${nome}` })
  const salvo = painel.waitForResponse((resposta) => resposta.url().endsWith('/venda'))
  await falta.click()
  await expect(painel.getByRole('button', { name: `Em falta. Voltar a vender: ${nome}` })).toBeVisible()
  expect((await salvo).status()).toBe(200)
  await semRolagemLateral(painel)

  await site.reload()
  const cartao = site.locator(`.cartao[data-produto="${produto.id}"]`)
  await expect(cartao).toContainText('Em falta')
  await expect(cartao).toContainText('R$ 135,50')
  await expect(cartao.getByRole('button', { name: /na sacola$/ })).toHaveCount(0)
  await naSacola(site, 0)
  await abrirSacola(site)
  await expect(site.getByText(`${nome} está em falta e saiu da sua sacola.`)).toBeVisible()
  await expect(site.getByText('Sua sacola está vazia.')).toBeVisible()

  // Serve qualquer pedido que já exista: o servidor limita quantos se fazem.
  const [ultimo] = await pedidosDe(horto)
  if (!ultimo) await pedir(browser, horto, [{ produtoId: (await umAVenda(horto)).id, quantidade: 3 }])
  const [pedido] = await pedidosDe(horto)
  if (!pedido) throw new Error('Sem pedido.')
  await horto.painel.exigir('PUT', `/api/painel/pedidos/${pedido.numero}/status`, { status: 'ENVIADO' })

  await painel.goto(`${PAINEL}/pedidos`)
  const noCartao = painel.getByRole('article').filter({ hasText: `Pedido ${pedido.numero}.` })
  await expect(noCartao).toBeVisible()
  await painel.getByRole('link', { name: 'Pedidos', exact: true }).last().click()
  await painel.waitForURL(`${PAINEL}/`)
  const antes = await vendidoNoMes(painel)
  await painel.goto(`${PAINEL}/pedidos`)
  await noCartao.getByRole('button', { name: 'Vendi', exact: true }).click()
  await expect(noCartao.getByText('Vendido', { exact: true })).toBeVisible()
  await expect(noCartao.getByRole('button', { name: 'Desfazer' })).toBeFocused()
  await painel.goto(PAINEL)
  await expect.poll(() => vendidoNoMes(painel)).toBe(antes + pedido.totalCentavos)
  await painel.goto(`${PAINEL}/pedidos`)
  await noCartao.getByRole('button', { name: 'Desfazer' }).click()
  await expect(noCartao.getByRole('button', { name: 'Vendi', exact: true })).toBeVisible()
  await painel.goto(PAINEL)
  await expect.poll(() => vendidoNoMes(painel)).toBe(antes)
  await semRolagemLateral(painel)
})

async function umAVenda(horto: Horto) {
  const { produtos } = await horto.painel.exigir<{ produtos: { id: number; emFalta: boolean }[] }>(
    'GET',
    '/api/painel/produtos',
  )
  const achado = produtos.find(({ emFalta }) => !emFalta)
  if (!achado) throw new Error('Nada à venda.')
  return achado
}

test('G. 30 toques na sacola e 20 no coração: conta certa e nenhuma sobra, nos seis estilos', async ({
  admin,
  horto,
  abrir,
  problemas,
}) => {
  const site = await abrir('about:blank')
  for (const modelo of MODELOS) {
    await horto.vestir(admin, modelo)
    await site.goto(horto.site)
    await expect(site.locator('.loja')).toHaveAttribute('data-estilo', modelo.toLowerCase())
    await expect(site.locator('.abertura')).toHaveCount(0)
    await naSacola(site, 0)
    const tulipas = site.getByRole('button', { name: 'Colocar Tulipas na sacola' })
    const dalias = site.getByRole('button', { name: 'Colocar Dálias rosa na sacola' })
    const coracao = site.getByRole('button', { name: 'Favoritar Tulipas', exact: true })
    // O que só se monta ao aparecer não conta como sobra.
    for (const secao of await site.locator('main > section').all()) {
      await secao.scrollIntoViewIfNeeded()
      await site.waitForTimeout(150)
    }
    await tulipas.scrollIntoViewIfNeeded()
    await site.waitForTimeout(1200)
    const contar = () =>
      site.evaluate(() => {
        const conta: Record<string, number> = {}
        for (const elemento of document.querySelectorAll('.loja *')) {
          const nome = `${elemento.parentElement?.getAttribute('class')} > ${elemento.tagName}.${elemento.getAttribute('class')}`
          conta[nome] = (conta[nome] ?? 0) + 1
        }
        return conta
      })
    const antes = await contar()

    for (let i = 0; i < 15; i++) {
      await tulipas.click()
      await dalias.click()
    }
    await naSacola(site, 30)
    for (let i = 0; i < 20; i++) await coracao.click()
    await expect(coracao).toHaveAttribute('aria-pressed', 'false')
    await expect(site.getByRole('button', { name: 'Favoritas, 0' })).toBeVisible()
    await expect(site.locator('.camada-do-voo, .petala-do-coracao')).toHaveCount(0)
    await expect.poll(contar, modelo).toEqual(antes)

    // Passa de 20 do mesmo produto: para no limite.
    for (let i = 0; i < 7; i++) await tulipas.click()
    await naSacola(site, 35)
    await expect(site.getByText('O máximo é 20 de cada. Sua sacola ficou com 20.')).toBeVisible()
    await site.evaluate(() => localStorage.clear())
  }
  expect(problemas).toEqual([])
})

test('sem movimento, os seis estilos fazem tudo', async ({ admin, horto, abrir, problemas }) => {
  for (const modelo of MODELOS.filter((um) => um !== 'RODA')) {
    await horto.vestir(admin, modelo)
    const site = await abrir(horto.site, undefined, { reducedMotion: 'reduce' })
    await expect(site.locator('html')).toHaveAttribute('data-movimento', 'parado')
    await expect(site.locator('.abertura, canvas.petalas')).toHaveCount(0)
    // O padrão respeita o aparelho: ninguém liga sozinho, e o botão diz como ligar.
    await expect(site.getByRole('button', { name: 'Ligar animações' })).toBeVisible()
    await expect(site.getByRole('button', { name: 'Parar animações' })).toHaveCount(0)
    await IDEIA_PROPRIA[modelo](site)
    await expect(site.getByRole('button', { name: 'Colocar Tulipas na sacola' }), modelo).toBeVisible({ timeout: 5000 })
    await site.getByRole('button', { name: 'Colocar Tulipas na sacola' }).click()
    await expect(site.locator('.camada-do-voo')).toHaveCount(0)
    await naSacola(site, 1)
    await site.context().close()
  }
  // Na RODA parada, o sorteio sai na hora, sem "Ôôô".
  await horto.vestir(admin, 'RODA')
  const site = await abrir(horto.site, undefined, { reducedMotion: 'reduce' })
  const sorteado = site.locator('.roda-cartao strong')
  const antes = await sorteado.innerText()
  await site.getByRole('button', { name: 'Gira!' }).click()
  await expect(sorteado).not.toHaveText(antes, { timeout: 500 })
  expect(problemas).toEqual([])
})

test('"Parar animações" para tudo na hora, vale na aba e volta', async ({
  admin,
  horto,
  abrir,
  problemas,
}) => {
  const site = await abrir('about:blank')
  for (const modelo of MODELOS) {
    await horto.vestir(admin, modelo)
    await site.goto(horto.site)
    await expect(site.locator('.loja')).toHaveAttribute('data-estilo', modelo.toLowerCase())
    await site.getByRole('button', { name: 'Parar animações' }).click()
    await expect(site.locator('html')).toHaveAttribute('data-movimento', 'parado')
    await expect(site.locator('canvas.petalas')).toHaveCount(0)
    // Nada corre, nem com o tempo.
    await site.evaluate(() => scrollTo(0, 0))
    await site.waitForTimeout(400)
    expect(
      await site.evaluate(
        () => document.getAnimations().filter(({ playState }) => playState === 'running').length,
      ),
    ).toBe(0)
    await site.reload()
    const ligar = site.getByRole('button', { name: 'Ligar animações' })
    await ligar.click()
    await expect(site.locator('html')).toHaveAttribute('data-movimento', /cheio|leve/)
  }
  expect(problemas).toEqual([])
})

test('a janela do produto tem endereço, e o botão voltar a fecha', async ({ admin, horto, abrir }) => {
  await horto.vestir(admin, 'TRACO')
  const { id } = await umAVenda(horto)
  const site = await abrir(`${horto.site}/produto/${id}`)
  await site.waitForURL(`${horto.site}/p/${id}`)
  await expect(site.getByRole('dialog')).toBeVisible()
  await site.keyboard.press('Escape')
  await site.waitForURL(`${horto.site}/`)

  const nome = site.locator('.cartao h3 button').first()
  await nome.click()
  await expect(site.getByRole('dialog')).toBeVisible()
  await site.goBack()
  await expect(site.getByRole('dialog')).toHaveCount(0)
  await expect(nome).toBeFocused()

  await site.goto(`${horto.site}/lista`)
  await expect(site.getByRole('dialog', { name: 'Sacola' })).toContainText('Sua sacola está vazia.')
  // Sem pedido em memória, a cena não existe.
  await site.goto(`${horto.site}/pronto`)
  await site.waitForURL(`${horto.site}/`)
  await expect(site.locator('.cena')).toHaveCount(0)
})

test('toque duplo em "Colocar na sacola" põe uma vez e não sai da loja', async ({
  admin,
  horto,
  abrir,
}) => {
  await horto.vestir(admin, 'PETALA')
  const site = await abrir(horto.site)
  await expect(site.locator('.abertura')).toHaveCount(0)
  await site.locator('.cartao h3').getByRole('button', { name: 'Tulipas', exact: true }).click()
  await site.getByRole('dialog').getByRole('button', { name: 'Colocar na sacola' }).dblclick()
  await site.waitForTimeout(800)
  expect(site.url()).toBe(`${horto.site}/`)
  await naSacola(site, 1)

  await site.locator('.cartao h3').getByRole('button', { name: 'Tulipas', exact: true }).click()
  await site.getByRole('dialog').getByRole('button', { name: 'Fechar' }).dblclick()
  await site.waitForTimeout(800)
  expect(site.url()).toBe(`${horto.site}/`)
})

test('"Conferir pedido" marca o que falta, e trocar para retirada não apaga o endereço', async ({
  admin,
  horto,
  abrir,
}) => {
  await horto.vestir(admin, 'MATA')
  const site = await abrir(horto.site)
  await colocarNaSacola(site, 'Tulipas')
  await abrirSacola(site)
  await site.getByRole('button', { name: 'Preencher entrega' }).click()
  await site.getByText('Entregar', { exact: true }).click()
  await site.getByText('Outra pessoa').click()
  const conferir = site.getByRole('button', { name: 'Conferir pedido' })
  await conferir.click()
  await expect(site.getByLabel('Seu nome')).toBeFocused()
  await expect(site.getByLabel('Seu nome')).toHaveAttribute('aria-invalid', 'true')
  await expect(site.locator('.erro-do-campo')).toHaveCount(9)
  await site.getByLabel('Seu nome').fill('Pessoa')
  await expect(site.locator('.erro-do-campo')).toHaveCount(8)
  await site.getByLabel('Rua').fill('Travessa Inventada')
  await site.getByText('Retirar na loja').click()
  await expect(site.getByLabel('Rua')).toHaveCount(0)
  await site.getByText('Entregar', { exact: true }).click()
  await expect(site.getByLabel('Rua')).toHaveValue('Travessa Inventada')
  // Fechar a sacola não perde o que foi escrito; recarregar perde, porque nada é guardado.
  await site.keyboard.press('Escape')
  await sacola(site).click()
  await site.getByRole('button', { name: 'Preencher entrega' }).click()
  await expect(site.getByLabel('Rua')).toHaveValue('Travessa Inventada')
  await nadaGuardado(site)
  await site.reload()
  await site.getByRole('button', { name: 'Preencher entrega' }).click()
  await expect(site.getByLabel('Seu nome')).toHaveValue('')
})

test('o painel não recebe nem mostra nada de visual', async ({ admin, horto, abrir }) => {
  await horto.vestir(admin, 'NOITE')
  const painel = await abrir('about:blank', await horto.painel.guardar())
  const respostas: { caminho: string; texto: Promise<string> }[] = []
  painel.on('response', (resposta) => {
    const { pathname } = new URL(resposta.url())
    if (pathname.startsWith('/api/')) {
      respostas.push({ caminho: pathname, texto: resposta.text().catch(() => '') })
    }
  })
  const { id } = await umAVenda(horto)
  for (const tela of ['/', '/pedidos', '/produtos', '/produtos/novo', `/produtos/${id}`, '/assinaturas', '/link', '/conta']) {
    await painel.goto(`${PAINEL}${tela}`)
    await expect(painel.locator('main h1').first()).toBeAttached()
    await painel.waitForLoadState('networkidle')
    await expect(painel.locator('body')).not.toContainText(/\b(estilo|visual|modelo|fonte|letra)s?\b/i)
    await expect(painel.locator('body')).not.toContainText(/noite|neon/i)
  }
  await expect(
    painel.getByText('Quer mudar algo na sua loja? Fale com quem cuida do seu site.'),
  ).toBeVisible()
  expect(new Set(respostas.map(({ caminho }) => caminho)).size).toBeGreaterThan(5)
  for (const { caminho, texto } of respostas) {
    const achado = /"(visual|modelo|letra|cores|cantos|frase|capaId|logoId)"|NOITE|TILTNEON|#[0-9a-f]{6}\b/i.exec(
      await texto,
    )
    expect(achado, caminho).toBeNull()
  }

  for (const [metodo, caminho] of [
    ['GET', '/api/admin/hortos'],
    ['GET', `/api/admin/hortos/${horto.id}`],
    ['PUT', `/api/admin/hortos/${horto.id}/visual`],
    ['GET', '/api/painel/visual'],
    ['PUT', '/api/painel/visual'],
  ] as const) {
    const { status } = await horto.painel.chamar(metodo, caminho, metodo === 'PUT' ? { modelo: 'RODA' } : undefined)
    expect(status, `${metodo} ${caminho}`).toBe(404)
  }
})
