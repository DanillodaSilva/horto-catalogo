import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContextoDaLoja } from '../../comum/useLoja'
import { CLUBE, lojaDeTeste, produtoDeTeste } from '../../dadosDeTeste'
import { paraPagina } from '../../filtro'
import { escolherMovimento } from '../../vivo/modoLeve'
import estilo from './index'
import { inclinacao, ondeEsta } from './balanco'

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

describe('traço', () => {
  it('a fila mostra até 8 flores, com setas, e o toque abre o produto', async () => {
    abrir(12)
    const fila = screen.getByRole('region', { name: 'Fila de flores' })
    const flores = fila.querySelectorAll<HTMLElement>('li button')
    expect(flores).toHaveLength(8)
    expect(screen.getByRole('button', { name: 'Próxima' })).toBeInTheDocument()
    await userEvent.click(flores[2] as HTMLElement)
    expect(abrirProduto).toHaveBeenCalledWith(3)
  })

  it('com até 3 flores, sem setas; sem produto, sem fila nem assinatura', () => {
    const { container, unmount } = abrir(3, null)
    expect(container.querySelectorAll('#fila li')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'Próxima' })).toBeNull()
    unmount()
    const vazia = abrir(0)
    expect(vazia.container.querySelector('#fila, #assinatura')).toBeNull()
    expect(screen.queryByText('Ver as hastes')).toBeNull()
    expect(screen.getByText(/preparando o catálogo/)).toBeInTheDocument()
  })

  it('o balanço para em 9 graus e diminui nas vizinhas', () => {
    expect(inclinacao(1000, 0)).toBe(9)
    expect(inclinacao(-1000, 1)).toBeCloseTo(-7.2)
    expect(inclinacao(1000, 2)).toBeCloseTo(5.4)
    expect(inclinacao(0, 0)).toBe(0)
  })

  it('sabe quando a fila chegou na ponta', () => {
    expect(ondeEsta(0, 0)).toBe('tudo')
    expect(ondeEsta(0, 900)).toBe('comeco')
    expect(ondeEsta(400, 900)).toBe('meio')
    expect(ondeEsta(899.5, 900)).toBe('fim')
  })
})
