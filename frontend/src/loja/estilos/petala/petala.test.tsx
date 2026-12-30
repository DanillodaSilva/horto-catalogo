import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ProdutoPublico } from '../../../api/tipos'
import { MolduraDaLoja } from '../../comum/MolduraDaLoja'
import { type AcoesDaLoja, ContextoDaLoja } from '../../comum/useLoja'
import { CLUBE, lojaDeTeste, produtoDeTeste } from '../../dadosDeTeste'
import { paraPagina } from '../../filtro'
import { dadosDaCompra, mudarDados, SEM_DADOS } from '../../sacola/estado'
import { LIMITES } from '../../sacola/validacao'
import petala from './index'

vi.mock('react-router', () => ({ Link: ({ children }: { children: string }) => children }))

const abrirProduto = vi.fn()

function desenhar(produtos: ProdutoPublico[]) {
  const acoes: AcoesDaLoja = {
    abrirProduto,
    porNaSacola: vi.fn(),
    porAssinatura: vi.fn(),
    abrirSacola: vi.fn(),
    abrirFavoritas: vi.fn(),
    chuva: vi.fn(),
  }
  const publica = lojaDeTeste({ produtos, clube: CLUBE })
  const valor = { ...acoes, loja: paraPagina(publica), publica, estilo: petala, previa: false }
  return render(
    <ContextoDaLoja value={valor}>
      <MolduraDaLoja />
    </ContextoDaLoja>,
  )
}

const ROSAS = produtoDeTeste(1, { nome: 'Rosas', fotoId: 'rosas', ocasioes: ['AMOR'] })
const JARDIM = produtoDeTeste(2, { nome: 'Jardim', fotoId: 'jardim', ocasioes: ['MAE', 'AMOR'] })
const SEM_OCASIAO = produtoDeTeste(3, { nome: 'Tulipas' })

beforeEach(() => {
  abrirProduto.mockClear()
  act(() => mudarDados(SEM_DADOS))
})

it('a ocasião escolhe o produto, pelo teclado, e sugere o cartão só se ele estiver vazio', async () => {
  const pessoa = userEvent.setup()
  desenhar([SEM_OCASIAO, ROSAS, JARDIM])
  const secao = screen.getByRole('heading', { name: 'As flores são para' }).closest('section') as HTMLElement
  const amor = within(secao).getByRole('button', { name: 'Um amor' })
  expect(amor).toHaveAttribute('aria-pressed', 'true')
  expect(secao).toHaveTextContent('Rosas')
  expect(within(secao).queryByRole('button', { name: 'Minha casa' })).toBeNull()

  amor.focus()
  await pessoa.tab()
  await pessoa.keyboard('{Enter}')
  expect(within(secao).getByRole('button', { name: 'Minha mãe' })).toHaveAttribute('aria-pressed', 'true')
  expect(secao).toHaveTextContent('Jardim')
  await waitFor(() => expect(secao.querySelectorAll('.foto-que-troca')).toHaveLength(1))

  await pessoa.click(within(secao).getByRole('button', { name: 'Ver buquê' }))
  expect(abrirProduto).toHaveBeenCalledWith(2)
  expect(dadosDaCompra().cartao).toBe('Mãe, obrigado por tudo que eu nem percebi.')

  await pessoa.click(amor)
  await pessoa.click(within(secao).getByRole('button', { name: 'Ver buquê' }))
  expect(dadosDaCompra().cartao).toBe('Mãe, obrigado por tudo que eu nem percebi.')
})

it('com menos de 2 ocasiões, mostra os 3 mais novos à venda', () => {
  const emFalta = produtoDeTeste(4, { nome: 'Lírio', emFalta: true })
  desenhar([emFalta, ROSAS, SEM_OCASIAO, produtoDeTeste(5), produtoDeTeste(6)])
  const secao = screen.getByRole('heading', { name: 'Acabaram de chegar' }).closest('section') as HTMLElement
  const nomes = within(secao).getAllByRole('button').map((botao) => botao.textContent)
  expect(nomes).toEqual(['Rosas', 'Tulipas', 'Produto 5', 'Ver produto'])
})

it('sem produto à venda não há ideia, cartão nem assinatura', () => {
  desenhar([])
  for (const id of ['ocasiao', 'cartao', 'assinatura']) expect(document.getElementById(id)).toBeNull()
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Flores para alegrar o dia')
  expect(document.querySelector('.inicio a')).toBeNull()
})

it('o bilhete acompanha o campo, que é o mesmo da sacola', async () => {
  const pessoa = userEvent.setup()
  desenhar([ROSAS])
  const bilhete = document.querySelector('.bilhete')
  expect(bilhete).toHaveTextContent('Escreva algo bonito aqui')
  const campo = screen.getByLabelText('Sua mensagem')
  expect(campo).toHaveAttribute('maxlength', String(LIMITES.cartao))
  await pessoa.type(campo, 'Oi, mãe')
  expect(bilhete).toHaveTextContent('Oi, mãe')
  expect(dadosDaCompra().cartao).toBe('Oi, mãe')
  act(() => mudarDados({ cartao: 'Veio da sacola' }))
  expect(campo).toHaveValue('Veio da sacola')
  const ideias = screen.getByRole('group', { name: 'Ideias de mensagem' })
  await pessoa.click(within(ideias).getByRole('button', { name: 'Pedir desculpa' }))
  expect(bilhete).toHaveTextContent('Errei. Posso tentar de novo?')
})
