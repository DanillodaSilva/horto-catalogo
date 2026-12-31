import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LojaPublica, Modelo } from '../../api/tipos'
import { lojaDeTeste } from '../dadosDeTeste'
import { REGISTRO } from '../estilos/registro'
import { paraPagina } from '../filtro'
import type { DefinicaoDoEstilo } from './contrato'
import { EstiloNeutro } from './EstiloNeutro'
import { Rodape } from './Rodape'
import { ContextoDaLoja } from './useLoja'

const nada = vi.fn()
function desenhar(
  mudancas: Partial<LojaPublica> = {},
  { previa = false, estilo = EstiloNeutro as DefinicaoDoEstilo } = {},
) {
  const publica = lojaDeTeste(mudancas)
  return render(
    <MemoryRouter>
      <ContextoDaLoja
        value={{
          loja: paraPagina(publica), publica, estilo, previa, abrirProduto: nada, porNaSacola: nada,
          porAssinatura: nada, abrirSacola: nada, abrirFavoritas: nada, chuva: nada,
        }}
      >
        <Rodape />
      </ContextoDaLoja>
    </MemoryRouter>,
  )
}
const rodape = () => screen.getByRole('contentinfo')
const dados = () => document.querySelector('.rodape-dados')?.textContent

let observar: (parte: number) => void
beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(avisar: (entradas: { isIntersecting: boolean; intersectionRatio: number }[]) => void) {
        observar = (parte) => avisar([{ isIntersecting: parte > 0, intersectionRatio: parte }])
      }
      observe = nada
      disconnect = nada
    },
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

describe('conteúdo', () => {
  it('mostra nome, cidade, dias, WhatsApp e privacidade', () => {
    desenhar()
    expect(dados()).toBe('Centro · Atendimento: segunda a sábado')
    const link = screen.getByRole('link', { name: 'Falar no WhatsApp' })
    expect(link).toHaveAttribute('href', 'https://wa.me/5500900000001')
    expect(link).toHaveAttribute('target', '_blank')
    expect(rodape()).toHaveTextContent('(00) 90000-0001')
    expect(screen.getByRole('link', { name: 'Privacidade' })).toHaveAttribute('href', '/privacidade')
    expect(document.querySelector('.rodape-nome')).not.toHaveAttribute('data-longo')
  })

  it('sem cidade, some junto o ponto', () => {
    desenhar({ cidade: null })
    expect(dados()).toBe('Atendimento: segunda a sábado')
  })

  it('com nome de 50 letras, a letra diminui', () => {
    const nome = 'Floricultura e Horto das Palmeiras Imperiais Reais'
    expect(nome).toHaveLength(50)
    desenhar({ nome })
    const elemento = document.querySelector('.rodape-nome')
    expect(elemento).toHaveTextContent(nome)
    expect(elemento).toHaveAttribute('data-longo')
  })

  it('na prévia, nada é link e o botão não faz nada', () => {
    const gravar = vi.spyOn(Storage.prototype, 'setItem')
    desenhar({}, { previa: true })
    expect(screen.queryByRole('link')).toBeNull()
    expect(rodape()).toHaveTextContent('Falar no WhatsApp')
    fireEvent.click(screen.getByRole('button', { name: 'Parar animações' }))
    expect(screen.getByRole('button', { name: 'Parar animações' })).toBeVisible()
    expect(gravar).not.toHaveBeenCalled()
    gravar.mockRestore()
  })
})

it('o botão troca o texto, guarda a escolha e fica com o foco', () => {
  desenhar()
  const botao = screen.getByRole('button', { name: 'Parar animações' })
  botao.focus()
  fireEvent.click(botao)
  expect(botao).toHaveTextContent('Ligar animações')
  expect(botao).toHaveFocus()
  expect(botao).not.toHaveAttribute('aria-pressed')
  expect(sessionStorage.getItem('movimento:v1')).toBe('parado')
  fireEvent.click(botao)
  expect(botao).toHaveTextContent('Parar animações')
  expect(sessionStorage.getItem('movimento:v1')).toBe('ligado')
})

it('o enfeite espera 20% do rodapé, e o contínuo só anda à vista', () => {
  desenhar()
  expect(rodape()).toHaveAttribute('data-enfeite', 'espera')
  observar(0.05)
  expect(rodape()).toHaveAttribute('data-a-vista')
  expect(rodape()).toHaveAttribute('data-enfeite', 'espera')
  observar(0.2)
  expect(rodape()).toHaveAttribute('data-enfeite', 'pronto')
  observar(0)
  expect(rodape()).not.toHaveAttribute('data-a-vista')
  expect(rodape()).toHaveAttribute('data-enfeite', 'pronto')
})

it('sem observador, nasce pronto', () => {
  vi.stubGlobal('IntersectionObserver', undefined)
  desenhar()
  expect(rodape()).not.toHaveAttribute('data-enfeite')
})

it.each<[Modelo, string, number]>([
  ['PETALA', 'i', 2],
  ['MATA', 'img[loading="lazy"]', 1],
  ['CORES', '*', 0],
  ['TRACO', 'path', 8],
  ['NOITE', 'i', 6],
  ['RODA', 'path', 8],
])('%s tem o próprio enfeite, escondido do leitor e sem texto', async (modelo, peca, quantas) => {
  const { default: estilo } = await REGISTRO[modelo]()
  desenhar({}, { estilo })
  const enfeite = rodape().firstElementChild as HTMLElement
  expect(enfeite).toHaveClass('rodape-enfeite')
  expect(enfeite).toHaveAttribute('aria-hidden', 'true')
  expect(enfeite.querySelectorAll(peca)).toHaveLength(quantas)
  expect(enfeite).toHaveTextContent('')
  expect(enfeite.querySelector('a, button, input, [tabindex]')).toBeNull()
  // O conteúdo é o mesmo nos seis.
  expect(dados()).toBe('Centro · Atendimento: segunda a sábado')
})
