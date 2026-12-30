import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContextoDaLoja } from '../../comum/useLoja'
import { CLUBE, lojaDeTeste, produtoDeTeste } from '../../dadosDeTeste'
import { paraPagina } from '../../filtro'
import { pararAnimacoes } from '../../vivo/modoLeve'
import estilo from './index'
import { criarLanterna, passeio } from './lanterna'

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
  pararAnimacoes(false)
  vi.clearAllMocks()
})

describe('noite', () => {
  it('o letreiro é o nome da loja, e a frase vai para "Sobre"', () => {
    abrir(8)
    expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName('Flor de Exemplo')
    expect(screen.getByRole('heading', { name: 'Flores para alegrar o dia' })).toBeInTheDocument()
  })

  it('cada foto do mural é um botão com o nome; a repetida sai do teclado', async () => {
    const { container } = abrir(4)
    const mural = [...container.querySelectorAll<HTMLElement>('.noite-mural button')]
    expect(mural).toHaveLength(6)
    expect(mural.filter(({ tabIndex }) => tabIndex === 0)).toHaveLength(4)
    expect(mural[4]).toHaveAttribute('aria-hidden', 'true')
    await userEvent.click(mural[1] as HTMLElement)
    expect(abrirProduto).toHaveBeenCalledWith(2)
  })

  it('acende tudo e apaga', async () => {
    const { container } = abrir(8)
    await userEvent.click(screen.getByRole('button', { name: 'Acender tudo' }))
    expect(container.querySelector('[data-aceso]')).not.toBeNull()
    const apagar = screen.getByRole('button', { name: 'Apagar' })
    expect(apagar).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(apagar)
    expect(container.querySelector('[data-aceso]')).toBeNull()
  })

  it('com 1 foto, a capa no lugar do mural; sem nada para ver, sem lanterna', () => {
    const { container, unmount } = abrir(1)
    expect(container.querySelector('.noite-mural')).toBeNull()
    expect(container.querySelector('[data-capa] img')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Acender tudo' })).toBeInTheDocument()
    unmount()
    abrir(0, null)
    expect(screen.queryByRole('button', { name: 'Acender tudo' })).toBeNull()
    expect(screen.queryByText('Ver a lista')).toBeNull()
  })

  it('sem movimento, a luz vai direto ao toque e nunca sai da tela', () => {
    pararAnimacoes(true)
    const luz = document.createElement('div')
    const lanterna = criarLanterna(document.createElement('div'), luz, 'parado')
    expect(luz.style.transform).toBe('translate3d(31%, 18%, 0px)')
    lanterna.mirar(0.5, 2, 0)
    expect(luz.style.transform).toBe('translate3d(25%, 50%, 0px)')
    lanterna.parar()
    for (let agora = 0; agora < 30_000; agora += 500) {
      for (const parte of passeio(agora)) {
        expect(parte).toBeGreaterThan(0)
        expect(parte).toBeLessThan(1)
      }
    }
  })
})
