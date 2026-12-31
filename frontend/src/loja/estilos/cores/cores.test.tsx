import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { ProdutoPublico } from '../../../api/tipos'
import { type AcoesDaLoja, ContextoDaLoja } from '../../comum/useLoja'
import { lojaDeTeste, produtoDeTeste } from '../../dadosDeTeste'
import { paraPagina } from '../../filtro'
import cores from './index'

const abrirProduto = vi.fn()
const chuva = vi.fn()

function desenhar(produtos: ProdutoPublico[], abertura = '#FFC62E') {
  const nada = vi.fn()
  const acoes: AcoesDaLoja = {
    abrirProduto,
    chuva,
    porNaSacola: nada,
    porAssinatura: nada,
    abrirSacola: nada,
    abrirFavoritas: nada,
  }
  const publica = lojaDeTeste({ produtos })
  publica.visual = { ...publica.visual, cores: { ...publica.visual.cores, abertura } }
  const loja = paraPagina(publica)
  return render(
    <div data-estilo="cores">
      <ContextoDaLoja value={{ ...acoes, loja, publica, estilo: cores, previa: false }}>
        <cores.Pagina loja={loja} previa={false} />
      </ContextoDaLoja>
    </div>,
  )
}

const AZUL = produtoDeTeste(1, { nome: 'Hortênsia', cor: 'AZUL' })
const GIRASSOL = produtoDeTeste(2, { nome: 'Girassol', cor: 'AMARELO' })
const pilula = () => document.querySelector('.disco-produto')

it('tocar em uma cor muda a loja inteira e o produto do disco, pelo teclado', async () => {
  const pessoa = userEvent.setup()
  const { container, unmount } = desenhar([AZUL, GIRASSOL])
  const raiz = container.firstElementChild as HTMLElement
  const botoes = within(screen.getByRole('group', { name: 'Cores' }))
  // Vale a cor do cadastro, que já é uma das cinco.
  expect(botoes.getByRole('button', { name: 'Amarelo' })).toHaveAttribute('aria-pressed', 'true')
  expect(raiz.dataset.cor).toBeUndefined()
  expect(pilula()).toHaveTextContent('Girassol')

  await pessoa.tab()
  await pessoa.tab()
  expect(botoes.getByRole('button', { name: 'Azul' })).toHaveFocus()
  await pessoa.keyboard('{Enter}')
  expect(raiz.dataset.cor).toBe('AZUL')
  expect(pilula()).toHaveTextContent('Hortênsia')
  expect(chuva).toHaveBeenCalledOnce()
  expect(container.querySelector('style')?.textContent).toContain('[data-produto="1"]')
  await waitFor(() => expect(container.querySelectorAll('.foto-que-troca')).toHaveLength(1))
  expect(container.querySelector('.fundo-vivo')?.children).toHaveLength(0)

  await pessoa.click(screen.getByRole('button', { name: 'Eu quero' }))
  expect(abrirProduto).toHaveBeenCalledWith(1)
  unmount()
  expect(raiz.dataset.cor).toBeUndefined()
})

it('com outra cor no cadastro, nenhuma vem marcada e o disco mostra o mais novo', () => {
  desenhar([AZUL, GIRASSOL], '#112233')
  const botoes = within(screen.getByRole('group', { name: 'Cores' })).getAllByRole('button')
  expect(botoes.map((botao) => botao.getAttribute('aria-pressed'))).toEqual(['false', 'false'])
  expect(pilula()).toHaveTextContent('Hortênsia')
})

it('com menos de 2 cores, mostra os 3 mais novos em miniatura', async () => {
  desenhar([3, 4, 5, 6].map((id) => produtoDeTeste(id)))
  expect(screen.queryByRole('group', { name: 'Cores' })).toBeNull()
  const nomes = screen.getAllByRole('button', { name: /^Ver Produto/ })
  expect(nomes).toHaveLength(3)
  await userEvent.click(nomes[1] as HTMLElement)
  expect(abrirProduto).toHaveBeenCalledWith(4)
})

it('sem produto, o disco mostra a capa e não há pílula', () => {
  desenhar([])
  expect(pilula()).toBeNull()
  expect(document.querySelector('.disco-foto .sem-foto')).toBeInTheDocument()
})
