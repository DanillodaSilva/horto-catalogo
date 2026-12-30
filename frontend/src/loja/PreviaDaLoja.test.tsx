import { render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { CLUBE, lojaDeTeste } from './dadosDeTeste'
import { paraPagina } from './filtro'
import { PreviaDaLoja } from './PreviaDaLoja'

it('desenha a loja inteira no quadro, sem rede, armazenamento, link nem animação', async () => {
  const rede = vi.fn()
  vi.stubGlobal('fetch', rede)
  localStorage.setItem('favoritas:v1', '[12]')
  const gravar = vi.spyOn(Storage.prototype, 'setItem')
  const loja = paraPagina(lojaDeTeste({ clube: CLUBE }))
  const { rerender } = render(<PreviaDaLoja loja={loja} largura={390} altura={700} />)

  const quadro = screen.getByTitle<HTMLIFrameElement>('Prévia da loja')
  expect(quadro).toHaveAttribute('tabindex', '-1')
  expect(quadro).not.toHaveAttribute('src')
  const pagina = () => quadro.contentDocument?.body as HTMLElement
  await waitFor(() => expect(pagina()).toHaveTextContent('Flores para alegrar o dia'))
  expect(pagina().firstElementChild).toHaveAttribute('inert')
  expect(pagina()).toHaveTextContent('Peônias com eucalipto')
  expect(pagina()).toHaveTextContent('Flores sem precisar lembrar')
  expect(pagina()).toHaveTextContent('Atendimento: segunda a sábado')
  expect(pagina().querySelector('canvas, .abertura, a[href^="http"], a[href^="/"]')).toBeNull()
  expect(pagina().querySelector('[data-favoritas]')).toHaveAttribute('aria-label', 'Favoritas, 0')
  const raiz = quadro.contentDocument?.documentElement as HTMLElement
  expect(raiz.dataset.movimento).toBe('parado')
  expect(raiz.style.getPropertyValue('--botao')).toBe(loja.visual.cores.botao)
  expect(document.documentElement.style.getPropertyValue('--botao')).toBe('')

  const visual = { ...loja.visual, frase: 'Buquês do dia', cores: { ...loja.visual.cores, botao: '#123456' } }
  rerender(<PreviaDaLoja loja={{ ...loja, visual }} largura={390} altura={700} />)
  await waitFor(() => expect(pagina()).toHaveTextContent('Buquês do dia'))
  expect(raiz.style.getPropertyValue('--botao')).toBe('#123456')
  expect(rede).not.toHaveBeenCalled()
  expect(gravar).not.toHaveBeenCalled()
})
