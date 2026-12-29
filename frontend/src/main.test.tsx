import { screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  document.cookie = 'dev_host=; path=/; max-age=0'
  document.body.innerHTML = ''
})

it.each([
  ['admin.localhost', '/', 'admin'],
  ['painel.localhost', '/', 'painel'],
  ['flordeexemplo.localhost', '/', 'loja'],
  ['localhost', '/', 'neutro'],
  ['192.0.2.10', '/', 'neutro'],
  ['192.0.2.10', '/_dev/painel', 'painel'],
  ['192.0.2.10', '/_dev/flordeexemplo', 'loja'],
])('%s%s abre a parte %s', async (hostname, pathname, parte) => {
  vi.stubGlobal('location', { hostname, pathname })
  document.body.innerHTML = '<div id="root"></div>'
  await import('./main')
  expect(await screen.findByRole('heading', { name: parte })).toBeInTheDocument()
})
