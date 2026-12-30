import { screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// Aqui só interessa qual parte abre; cada uma tem os próprios testes.
vi.mock('./loja/index', () => ({ default: () => <h1>Loja</h1> }))
vi.mock('./painel/index', () => ({ default: () => <h1>Painel</h1> }))
vi.mock('./admin/index', () => ({ default: () => <h1>Admin</h1> }))

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>'
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  document.cookie = 'dev_host=; path=/; max-age=0'
  document.head.innerHTML = ''
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('style')
})

function abrirEm(hostname: string, pathname = '/') {
  vi.stubGlobal('location', { hostname, host: hostname, pathname, protocol: 'http:', replace: vi.fn() })
  return import('./main')
}

it.each([
  ['admin.localhost', 'Admin'],
  ['painel.localhost', 'Painel'],
  ['flordeexemplo.localhost', 'Loja'],
  ['localhost', 'Horto'],
  ['www.localhost', 'Horto'],
  ['192.0.2.10', 'Horto'],
])('sem meta, %s abre %s', async (hostname, titulo) => {
  await abrirEm(hostname)
  expect(await screen.findByRole('heading', { name: titulo }, { timeout: 4000 })).toBeInTheDocument()
})

it.each([
  ['PAUSADA', 'Loja temporariamente indisponível por questões internas'],
  ['DESCONHECIDO', 'Página não encontrada'],
  ['PAINEL', 'Painel'],
])('a meta %s vale mais que o endereço', async (contexto, titulo) => {
  document.head.innerHTML = `<meta name="app:contexto" content="${contexto}">`
  await abrirEm('flordeexemplo.localhost')
  expect(await screen.findByRole('heading', { name: titulo }, { timeout: 4000 })).toBeInTheDocument()
})

it('no celular, o cookie dev_host escolhe a parte', async () => {
  document.cookie = 'dev_host=painel; path=/'
  await abrirEm('192.0.2.10')
  expect(await screen.findByRole('heading', { name: 'Painel' })).toBeInTheDocument()
})

it('/_dev/{alvo} guarda a escolha e volta para o começo', async () => {
  await abrirEm('192.0.2.10', '/_dev/flordeexemplo')
  await vi.waitFor(() => expect(location.replace).toHaveBeenCalledWith('/'), 4000)
  expect(document.cookie).toContain('dev_host=flordeexemplo')
})

it('a loja começa sem as cores da gestão', async () => {
  await abrirEm('flordeexemplo.localhost')
  await screen.findByRole('heading', { name: 'Loja' })
  expect(document.documentElement.style.getPropertyValue('--fundo')).toBe('#ffffff')
})

it.each([
  [true, 'folha-esquerda-em-pe.webp', 'folha-direita-em-pe.webp'],
  [false, 'folha-esquerda.webp', 'folha-direita.webp'],
])('a MATA adianta só as folhas da tela (em pé: %s), e só na primeira tela', async (emPe, ...folhas) => {
  const responder = (modelo: string) => {
    const corpo = JSON.stringify({ visual: { modelo, letra: 'QUICKSAND', capaId: 'capa-1' }, produtos: [] })
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(corpo))))
    vi.stubGlobal('matchMedia', (consulta: string) => ({ matches: consulta === '(max-aspect-ratio: 4/5)' && emPe }))
  }
  const adiantadas = () =>
    [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="preload"]')]
      .map(({ href }) => href.split('/').at(-1))
      .filter((nome) => nome?.includes('folha'))
  const daFoto = () =>
    [...document.head.querySelectorAll('link')].find(({ imageSrcset }) => imageSrcset?.includes('capa-1'))

  responder('MATA')
  await abrirEm('flordeexemplo.localhost')
  await vi.waitFor(() => expect(daFoto()).toBeDefined())
  expect(adiantadas()).toEqual(folhas)

  for (const [modelo, caminho] of [['TRACO', '/'], ['MATA', '/privacidade']] as const) {
    document.head.innerHTML = ''
    vi.resetModules()
    responder(modelo)
    await abrirEm('flordeexemplo.localhost', caminho)
    if (caminho === '/') await vi.waitFor(() => expect(daFoto()).toBeDefined())
    else await new Promise((pronto) => setTimeout(pronto, 50))
    expect(adiantadas()).toEqual([])
  }
})

it('a foto da primeira tela começa a descer antes da loja', async () => {
  const corpo = JSON.stringify({ visual: { modelo: 'TRACO', letra: 'POIRET', capaId: 'capa-1' }, produtos: [] })
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(corpo))))
  await abrirEm('flordeexemplo.localhost')
  await vi.waitFor(() => expect(document.head.querySelector('link[rel="preload"]')).not.toBeNull())
  expect(fetch).toHaveBeenCalledOnce()
})
