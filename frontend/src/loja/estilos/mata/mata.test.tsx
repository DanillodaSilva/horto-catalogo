import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { ProdutoPublico } from '../../../api/tipos'
import { type AcoesDaLoja, ContextoDaLoja } from '../../comum/useLoja'
import { lojaDeTeste, produtoDeTeste } from '../../dadosDeTeste'
import { paraPagina } from '../../filtro'
import { EM_PE, folhasDaTela } from './arquivosDasFolhas'
import mata from './index'
import { andar, maisPerto } from './posicoes'

const abrirProduto = vi.fn()

function desenhar(produtos: ProdutoPublico[]) {
  const nada = vi.fn()
  const acoes: AcoesDaLoja = {
    abrirProduto,
    porNaSacola: nada,
    porAssinatura: nada,
    abrirSacola: nada,
    abrirFavoritas: nada,
    chuva: nada,
  }
  const publica = lojaDeTeste({ produtos })
  const loja = paraPagina(publica)
  return render(
    <ContextoDaLoja value={{ ...acoes, loja, publica, estilo: mata, previa: false }}>
      <mata.Pagina loja={loja} previa={false} />
    </ContextoDaLoja>,
  )
}

const SAMAMBAIA = produtoDeTeste(1, { nome: 'Samambaia', luz: ['SOMBRA'] })
const CACTO = produtoDeTeste(2, { nome: 'Cacto', luz: ['PLENO'] })
const plantas = () =>
  [...document.querySelectorAll('.luz-plantas strong')].map(({ textContent }) => textContent)

it('o controle pula as posições sem planta, nos dois sentidos', () => {
  expect(andar([0, 1, 3], 1, 2)).toBe(3)
  expect(andar([0, 1, 3], 3, 2)).toBe(1)
  expect(andar([1, 3], 3, 0)).toBe(1)
  expect(andar([0, 1], 0, 3)).toBe(1)
  expect(maisPerto([0, 3], 1)).toBe(0)
})

it('muda a luz e mostra só as plantas daquela posição', () => {
  desenhar([CACTO, SAMAMBAIA])
  const controle = screen.getByRole('slider', { name: 'Quanta luz tem o seu cantinho?' })
  expect(controle).toHaveAttribute('aria-valuetext', 'Quase nada de luz')
  expect(plantas()).toEqual(['Samambaia'])
  fireEvent.change(controle, { target: { value: '1' } })
  expect(controle).toHaveValue('3')
  expect(controle).toHaveAttribute('aria-valuetext', 'Sol o dia todo')
  expect(plantas()).toEqual(['Cacto'])
  fireEvent.click(document.querySelector('.luz-plantas button') as Element)
  expect(abrirProduto).toHaveBeenCalledWith(2)
})

it('com menos de 2 posições, mostra as 3 mais novas e nenhum controle', () => {
  desenhar([CACTO, ...[3, 4, 5].map((id) => produtoDeTeste(id))])
  expect(screen.getByRole('heading', { name: 'Chegaram agora' })).toBeVisible()
  expect(screen.queryByRole('slider')).toBeNull()
  expect(plantas()).toEqual(['Cacto', 'Produto 3', 'Produto 4'])
})

it('as folhas da primeira tela são as que main.tsx adianta, com a mesma condição', () => {
  desenhar([])
  const naTela = [...document.querySelectorAll('.folhas picture')]
  expect(naTela.map((folha) => folha.querySelector('source')?.getAttribute('srcset'))).toEqual(folhasDaTela(true))
  expect(naTela.map((folha) => folha.querySelector('source')?.media)).toEqual([EM_PE, EM_PE])
  expect(naTela.map((folha) => folha.querySelector('img')?.getAttribute('src'))).toEqual(folhasDaTela(false))
})

it('sem produto não há seção de luz nem botão para ela', () => {
  desenhar([])
  expect(document.getElementById('luz')).toBeNull()
  expect(document.querySelector('a[href="#luz"]')).toBeNull()
})
