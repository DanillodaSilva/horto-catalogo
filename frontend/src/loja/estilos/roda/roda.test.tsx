import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContextoDaLoja } from '../../comum/useLoja'
import { CLUBE, lojaDeTeste, produtoDeTeste } from '../../dadosDeTeste'
import { paraPagina } from '../../filtro'
import { escolherMovimento } from '../../vivo/modoLeve'
import estilo from './index'
import { giroAte, petalaNoAlto, sortear } from './sorteio'

const abrirProduto = vi.fn()

function abrir(quantos: number, foto: string | null = 'foto.jpg', previa = false) {
  const base = lojaDeTeste()
  const produtos = Array.from({ length: quantos }, (_, indice) =>
    produtoDeTeste(indice + 1, { fotoId: foto && `${indice + 1}-${foto}` }),
  )
  const loja = paraPagina({
    ...base,
    produtos,
    clube: CLUBE,
    visual: { ...base.visual, apoio: 'Um apoio', sobre: 'Um texto', capaId: foto && 'capa.jpg' },
  })
  const nada = () => undefined
  const valor = {
    abrirProduto,
    porNaSacola: nada,
    porAssinatura: nada,
    abrirSacola: nada,
    abrirFavoritas: nada,
    chuva: nada,
    loja,
    estilo,
    previa,
    publica: null,
  }
  return render(
    <ContextoDaLoja value={valor}>
      <estilo.Pagina loja={loja} previa={previa} />
    </ContextoDaLoja>,
  )
}

afterEach(() => {
  escolherMovimento('ligado')
  vi.clearAllMocks()
})

const cartao = (container: HTMLElement) => container.querySelector('.roda-cartao') as HTMLElement
const giroDoDisco = (container: HTMLElement) =>
  Number(container.querySelector<HTMLElement>('[data-giro]')?.dataset.giro)

describe('roda', () => {
  it('a pétala escolhida sempre para no alto, depois das voltas inteiras', () => {
    let giro = 0
    for (const petala of [3, 7, 1, 0, 6, 2, 5, 4, 4]) {
      const final = giroAte(giro, petala, 4)
      expect(final - giro).toBeGreaterThanOrEqual(1440)
      expect(final - giro).toBeLessThan(1800)
      expect(petalaNoAlto(final)).toBe(petala)
      giro = final
    }
  })

  it('nunca sorteia a mesma pétala nem o mesmo produto repetido', () => {
    const roda = [1, 2, 3, 4, 5, 1, 2, 3].map((id) => produtoDeTeste(id))
    for (let atual = 0; atual < 8; atual++) {
      for (let acaso = 0; acaso <= 1; acaso += 0.05) {
        const sorteada = sortear(roda, atual, acaso)
        expect(roda[sorteada]?.id).toBeDefined()
        expect(roda[sorteada]?.id).not.toBe(roda[atual]?.id)
      }
    }
  })

  it.each([4, 6, 8, 12])('com %i produtos, o cartão mostra a pétala que está no alto', async (quantos) => {
    escolherMovimento('parado')
    const { container } = abrir(quantos)
    const fotos = [...container.querySelectorAll('.roda-disco image')]
    expect(fotos).toHaveLength(2)
    // Foto que falha também solta as outras.
    fotos.forEach((foto, indice) => (indice ? fireEvent.error(foto) : fireEvent.load(foto)))
    expect(container.querySelectorAll('.roda-disco image')).toHaveLength(8)
    for (let vez = 0; vez < 12; vez++) {
      await userEvent.click(screen.getByRole('button', { name: 'Gira!' }))
      const produto = (petalaNoAlto(giroDoDisco(container)) % Math.min(quantos, 8)) + 1
      expect(cartao(container)).toHaveTextContent(`Produto ${produto}`)
      expect(container.querySelector('[aria-live="polite"].so-leitor')).toHaveTextContent(
        /^Produto \d+, R\$/,
      )
    }
  })

  it('girando, não aceita outro toque e só troca o cartão quando para', async () => {
    let terminar: () => void = () => undefined
    const animate = vi.fn(() => ({
      finished: new Promise<void>((pronto) => (terminar = pronto)),
      cancel: vi.fn(),
    }))
    Element.prototype.animate = animate as unknown as Element['animate']
    try {
      const { container } = abrir(8)
      await userEvent.click(screen.getByRole('button', { name: 'Gira!' }))
      const girando = screen.getByRole('button', { name: 'Ôôô' })
      await userEvent.click(girando)
      expect(animate).toHaveBeenCalledOnce()
      expect(cartao(container)).toHaveTextContent('Produto 1')
      terminar()
      expect(await screen.findByRole('button', { name: 'Gira!' })).toBeInTheDocument()
      const produto = petalaNoAlto(giroDoDisco(container)) + 1
      expect(produto).not.toBe(1)
      expect(cartao(container)).toHaveTextContent(`Produto ${produto}`)
    } finally {
      delete (Element.prototype as Partial<Element>).animate
    }
  })

  it('com menos de 4, uma foto só; sem produto, sem cartão', async () => {
    const { container, unmount } = abrir(3)
    expect(screen.queryByRole('button', { name: 'Gira!' })).toBeNull()
    expect(container.querySelector('.roda-unica img')).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Quero essa' }))
    expect(abrirProduto).toHaveBeenCalledWith(1)
    unmount()
    abrir(0, null)
    expect(screen.queryByRole('button', { name: 'Quero essa' })).toBeNull()
    expect(screen.queryByText('Girar de novo')).toBeNull()
  })
})
