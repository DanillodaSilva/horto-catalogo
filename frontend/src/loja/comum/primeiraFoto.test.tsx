import { render, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { larguras } from '../../api/foto'
import type { Modelo } from '../../api/tipos'
import { lojaDeTeste, produtoDeTeste } from '../dadosDeTeste'
import { paraPagina } from '../filtro'
import { primeiraFoto } from './primeiraFoto'
import { carregarEstilo } from './useEstilo'
import { type AcoesDaLoja, ContextoDaLoja } from './useLoja'

const nada = vi.fn()
const ACOES: AcoesDaLoja = {
  abrirProduto: nada,
  chuva: nada,
  porNaSacola: nada,
  porAssinatura: nada,
  abrirSacola: nada,
  abrirFavoritas: nada,
}
const PRODUTOS = [
  produtoDeTeste(1, { nome: 'Rosa', fotoId: 'foto-1', cor: 'AZUL' }),
  produtoDeTeste(2, { nome: 'Lírio', fotoId: 'foto-2', cor: 'AMARELO' }),
  produtoDeTeste(3, { nome: 'Cravo', fotoId: 'foto-3' }),
]

const MODELOS: Modelo[] = ['PETALA', 'MATA', 'CORES', 'TRACO', 'NOITE']
const CASOS = MODELOS.flatMap((modelo) => [
  { modelo, quantos: 3 },
  { modelo, quantos: 0 },
])

it.each(CASOS)('$modelo com $quantos produtos adianta a foto que mostra', async ({ modelo, quantos }) => {
  const publica = lojaDeTeste({ produtos: PRODUTOS.slice(0, quantos) })
  publica.visual = {
    ...publica.visual,
    modelo,
    capaId: 'capa',
    cores: { ...publica.visual.cores, abertura: '#ffc62e' },
  }
  const estilo = await carregarEstilo(modelo)
  if (!estilo) throw new Error('Sem estilo')
  const loja = paraPagina(publica)
  render(
    <ContextoDaLoja value={{ ...ACOES, loja, publica, estilo, previa: false }}>
      <estilo.Pagina loja={loja} previa={false} />
    </ContextoDaLoja>,
  )
  const foto = primeiraFoto(publica)
  await waitFor(() => {
    const naTela = document.querySelector('[data-inicio] img[fetchpriority="high"]')
    expect(naTela).toHaveAttribute('srcset', larguras(foto.id ?? ''))
    expect(naTela).toHaveAttribute('sizes', foto.sizes)
  })
})
