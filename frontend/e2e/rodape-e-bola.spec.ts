import type { Page } from '@playwright/test'
import { ADMIN, expect, MODELOS, test } from './apoio'
import { dedoOuMouse, ehCelular, naSacola, semRolagemLateral } from './loja'

test.describe.configure({ timeout: 120_000 })

const NOMES = ['Quase nada de luz', 'Claro, mas sem sol', 'Sol de manhã', 'Sol o dia todo'] as const

/** Espera a tela acompanhar o último movimento. */
const doisQuadros = (pagina: Page) =>
  pagina.evaluate(() => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))))

const centroDaBola = (pagina: Page) =>
  pagina.locator('.luz-bola').evaluate((bola) => {
    const { left, width } = bola.getBoundingClientRect()
    return left + width / 2
  })
const desenho = (pagina: Page) =>
  pagina.evaluate(() => {
    const opacidade = (nome: string) =>
      Number(getComputedStyle(document.querySelector(`[data-luz='${nome}']`) as Element).opacity)
    return { lua: opacidade('lua'), sol: opacidade('sol'), amarelo: opacidade('amarelo'), raios: opacidade('raios') }
  })

async function abrirLuz(pagina: Page) {
  const caixa = pagina.locator('.luz-controle')
  await caixa.evaluate((elemento) => elemento.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await doisQuadros(pagina)
  const area = await caixa.boundingBox()
  if (!area) throw new Error('Controle sem área.')
  return {
    controle: pagina.getByRole('slider', { name: 'Quanta luz tem o seu cantinho?' }),
    y: area.y + area.height / 2,
    /** De 0 a 3, onde fica o centro da bola. */
    x: (posicao: number) => area.x + 23 + ((area.width - 46) * posicao) / 3,
  }
}

test('A. MATA: a bola vai da lua ao sol debaixo do ponteiro, e volta', async ({
  admin,
  horto,
  abrir,
  problemas,
}) => {
  await horto.vestir(admin, 'MATA')
  const site = await abrir(horto.site)
  const { controle, x, y } = await abrirLuz(site)
  const rotulo = site.locator('.luz-rotulo')
  const anuncio = site.locator('.luz [aria-live]')
  await expect(rotulo).toHaveText(NOMES[1])
  await rotulo.evaluate((elemento) => {
    const passou: string[] = []
    new MutationObserver(() => {
      passou.push(elemento.textContent ?? '')
      document.documentElement.dataset.passou = passou.join('|')
    }).observe(elemento, { childList: true, characterData: true, subtree: true })
  })

  // Agarra a bola onde ela está e vai devagar, sem soltar.
  const ponteiro = await dedoOuMouse(site)
  await ponteiro.apertar(x(1), y)
  const ir = async (de: number, ate: number) => {
    const passos = 30
    for (let passo = 1; passo <= passos; passo++) {
      const alvo = x(de + ((ate - de) * passo) / passos)
      await ponteiro.mover(alvo, y)
      await doisQuadros(site)
      expect(Math.abs((await centroDaBola(site)) - alvo)).toBeLessThan(1.5)
    }
  }
  await ir(1, 0)
  expect(await desenho(site)).toEqual({ lua: 1, sol: 0, amarelo: 0, raios: 0 })
  await ir(0, 1.5)
  const meio = await desenho(site)
  expect(meio.sol).toBe(1)
  expect(meio.lua).toBeGreaterThan(0)
  expect(meio.lua).toBeLessThan(0.3)
  await ir(1.5, 3)
  expect(await desenho(site)).toEqual({ lua: 0, sol: 1, amarelo: 1, raios: 1 })
  await ir(3, 0)
  expect(await desenho(site)).toEqual({ lua: 1, sol: 0, amarelo: 0, raios: 0 })
  // Cada lugar trocou uma vez por passagem, sem piscar, e o leitor de tela ficou quieto.
  expect((await site.locator('html').getAttribute('data-passou'))?.split('|')).toEqual([
    NOMES[0], NOMES[1], NOMES[2], NOMES[3], NOMES[2], NOMES[1], NOMES[0],
  ])
  await expect(anuncio).toBeEmpty()

  // Solta entre duas posições: vai para a mais próxima, e só então anuncia.
  await ir(0, 1.7)
  await ponteiro.soltar()
  await expect(controle).toHaveAttribute('aria-valuetext', NOMES[2])
  await expect.poll(async () => Math.abs((await centroDaBola(site)) - x(2))).toBeLessThan(1)
  await expect(anuncio).toHaveText('Buquê da festa')
  await expect(site.locator('.luz-plantas')).toContainText('Buquê da festa')

  // Toque na linha.
  await ponteiro.apertar(x(3), y)
  await ponteiro.soltar()
  await expect(controle).toHaveAttribute('aria-valuetext', NOMES[3])
  await expect.poll(async () => Math.abs((await centroDaBola(site)) - x(3))).toBeLessThan(1)

  // Teclado, do lugar em que a mão deixou.
  await expect(controle).toBeFocused()
  for (const [tecla, lugar] of [
    ['ArrowLeft', 2], ['Home', 0], ['ArrowRight', 1], ['ArrowUp', 2], ['End', 3],
  ] as const) {
    await site.keyboard.press(tecla)
    await expect(controle).toHaveAttribute('aria-valuetext', NOMES[lugar])
    await expect(controle).toHaveValue(String(lugar))
    await expect.poll(async () => Math.abs((await centroDaBola(site)) - x(lugar))).toBeLessThan(1)
  }
  await semRolagemLateral(site)
  expect(problemas).toEqual([])
})

test('B. aparelho com menos movimento: a loja nasce parada e só o botão liga', async ({
  admin,
  horto,
  abrir,
  problemas,
}) => {
  await horto.vestir(admin, 'NOITE')
  const site = await abrir(horto.site, undefined, { reducedMotion: 'reduce' })
  const html = site.locator('html')
  const correndo = (pagina: Page) =>
    pagina.evaluate(() => document.getAnimations().filter(({ playState }) => playState === 'running').length)
  const ligar = site.getByRole('button', { name: 'Ligar animações' })
  await expect(html).toHaveAttribute('data-movimento', 'parado')
  await ligar.scrollIntoViewIfNeeded()
  await expect.poll(() => correndo(site)).toBe(0)

  await ligar.click()
  const parar = site.getByRole('button', { name: 'Parar animações' })
  await expect(parar).toBeFocused()
  await expect(html).toHaveAttribute('data-movimento', /cheio|leve/)
  // Mexe de verdade: nenhuma regra do aparelho segura as animações.
  await expect.poll(() => correndo(site)).toBeGreaterThan(0)
  await expect(site.locator('.abertura')).toHaveCount(0)

  await site.reload()
  await expect(parar).toBeVisible()
  await expect(html).toHaveAttribute('data-movimento', /cheio|leve/)
  await expect(site.locator('.abertura')).toHaveCount(0)

  const outraAba = await site.context().newPage()
  await outraAba.goto(horto.site)
  await expect(outraAba.getByRole('button', { name: 'Ligar animações' })).toBeVisible()
  await expect(outraAba.locator('html')).toHaveAttribute('data-movimento', 'parado')
  await outraAba.close()

  await parar.click()
  await expect(html).toHaveAttribute('data-movimento', 'parado')
  await expect.poll(() => correndo(site)).toBe(0)

  // Na administração, a prévia não se mexe nem com o aparelho liberando.
  const editor = await abrir(`${ADMIN}/hortos/${horto.id}/visual`, await admin.guardar(), {
    reducedMotion: 'no-preference',
  })
  const previa = editor.frameLocator('iframe[title="Prévia da loja"]')
  await expect(previa.locator('footer')).toContainText('Parar animações')
  await expect(previa.locator('footer a[href*="wa.me"]')).toHaveCount(0)
  await expect
    .poll(() =>
      editor.evaluate(
        () =>
          document
            .querySelector('iframe')
            ?.contentDocument?.getAnimations()
            .filter(({ playState }) => playState === 'running').length,
      ),
    )
    .toBe(0)
  expect(problemas).toEqual([])
})

test('C. os seis rodapés cabem nas medidas', async ({ admin, horto, abrir, problemas }) => {
  const site = await abrir('about:blank')
  const telas = ehCelular(site)
    ? ([[390, 844, 300]] as const)
    : ([[1440, 900, 200], [768, 1024, 240]] as const)
  for (const modelo of MODELOS) {
    await horto.vestir(admin, modelo)
    for (const [width, height, limite] of telas) {
      await site.setViewportSize({ width, height })
      await site.goto(horto.site)
      const rodape = site.locator('.rodape')
      await rodape.scrollIntoViewIfNeeded()
      await expect(rodape).toHaveAttribute('data-enfeite', 'pronto')
      const onde = `${modelo} em ${width}`
      const medidas = await rodape.evaluate((elemento) => {
        const caixa = elemento.getBoundingClientRect()
        const enfeite = elemento.querySelector('.rodape-enfeite')?.getBoundingClientRect()
        const alvos = [...elemento.querySelectorAll('a, button')].map((alvo) => alvo.getBoundingClientRect())
        return {
          altura: caixa.bottom - Math.min(caixa.top, enfeite?.top ?? caixa.top),
          menorToque: Math.min(...alvos.map(({ height: altura }) => altura)),
          dentro: alvos.every(({ left, right }) => left >= 0 && right <= innerWidth),
          menorLetra: Math.min(
            ...[...elemento.querySelectorAll('.rodape-dados, .rodape-numero, .rodape-fim > *')].map((texto) =>
              Number.parseFloat(getComputedStyle(texto).fontSize),
            ),
          ),
        }
      })
      expect(medidas.altura, onde).toBeLessThanOrEqual(limite)
      expect(medidas.menorToque, onde).toBeGreaterThanOrEqual(44)
      expect(medidas.menorLetra, onde).toBeGreaterThanOrEqual(14)
      expect(medidas.dentro, onde).toBe(true)
      await expect(rodape).toContainText('Centro · Atendimento:')
      await expect(rodape.getByRole('link', { name: 'Falar no WhatsApp' })).toHaveAttribute(
        'href',
        `https://wa.me/${horto.whatsapp}`,
      )
      await semRolagemLateral(site)
    }
  }
  await naSacola(site, 0)
  expect(problemas).toEqual([])
})
