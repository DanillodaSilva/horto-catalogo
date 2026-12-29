import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type SyntheticEvent, useState } from 'react'
import { createMemoryRouter, Link, MemoryRouter, Outlet, RouterProvider, useNavigate } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ErroApi, ErroSemInternet } from '../api/cliente'
import * as foto from '../api/foto'
import { useFocoNoTitulo } from '../util/foco'
import { avisar } from './avisar'
import { Avisos } from './Avisos'
import { Botao } from './Botao'
import { Campo, CampoSenha } from './Campo'
import { CartaoDeProduto } from './CartaoDeProduto'
import { Chave } from './Chave'
import { Confirmacao } from './Confirmacao'
import { EscolhaDeFoto } from './EscolhaDeFoto'
import { Foto } from './Foto'
import { Opcoes, OpcoesDeMarcar } from './Opcoes'
import { Quantidade } from './Quantidade'
import { SairSemSalvar } from './SairSemSalvar'
import { SEM_PERGUNTAR } from './semPerguntar'
import { SemInternet } from './SemInternet'

describe('Botao', () => {
  it('ocupado não aceita outro toque nem Enter no formulário, e mantém o foco', async () => {
    const enviar = vi.fn((evento: SyntheticEvent) => evento.preventDefault())
    render(
      <form onSubmit={enviar}>
        <Campo rotulo="Nome" />
        <Botao type="submit" ocupado textoOcupado="Salvando">
          Salvar
        </Botao>
      </form>,
    )
    const botao = screen.getByRole('button', { name: 'Salvando' })
    await userEvent.click(botao)
    expect(botao).toHaveFocus()
    await userEvent.type(screen.getByLabelText('Nome'), 'a{Enter}')
    expect(enviar).not.toHaveBeenCalled()
    expect(botao).toHaveAttribute('aria-busy', 'true')
  })
})

describe('Campo', () => {
  it('liga rótulo, erro e apoio', () => {
    render(<Campo rotulo="Nome" erro="Escreva o nome." apoio="Até 60." />)
    const campo = screen.getByLabelText('Nome')
    expect(campo).toBeInvalid()
    expect(campo).toHaveAccessibleDescription('Escreva o nome. Até 60.')
  })

  it('mostra e oculta a senha', async () => {
    render(<CampoSenha rotulo="Senha" />)
    const campo = screen.getByLabelText('Senha')
    expect(campo).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar: Senha' }))
    expect(campo).toHaveAttribute('type', 'text')
  })
})

it('Chave é um switch com nome', async () => {
  const mudar = vi.fn()
  render(<Chave ligada aoMudar={mudar} aria-label="À venda: Rosa" />)
  await userEvent.click(screen.getByRole('switch', { name: 'À venda: Rosa', checked: true }))
  expect(mudar).toHaveBeenCalledWith(false)
})

describe('Opcoes', () => {
  const DIAS = [
    { valor: 'SEG', rotulo: 'Seg', nome: 'segunda' },
    { valor: 'TER', rotulo: 'Ter', nome: 'terça' },
    { valor: 'QUA', rotulo: 'Qua', nome: 'quarta' },
  ]

  it('muda pelo teclado', async () => {
    const mudar = vi.fn()
    render(<Opcoes titulo="Para quando?" opcoes={DIAS} valor="SEG" aoMudar={mudar} />)
    await userEvent.tab()
    await userEvent.keyboard('{ArrowRight}')
    expect(mudar).toHaveBeenCalledExactlyOnceWith('TER')
  })

  it('marcar várias devolve na ordem das opções', async () => {
    const mudar = vi.fn()
    render(<OpcoesDeMarcar titulo="Dias" opcoes={DIAS} valores={['QUA']} aoMudar={mudar} />)
    await userEvent.click(screen.getByRole('checkbox', { name: 'segunda' }))
    expect(mudar).toHaveBeenLastCalledWith(['SEG', 'QUA'])
    await userEvent.click(screen.getByRole('checkbox', { name: 'quarta' }))
    expect(mudar).toHaveBeenLastCalledWith([])
  })
})

describe('Quantidade', () => {
  it('para em 1 e em 20', async () => {
    const mudar = vi.fn()
    const { rerender } = render(<Quantidade valor={1} aoMudar={mudar} />)
    await userEvent.click(screen.getByRole('button', { name: 'Menos' }))
    rerender(<Quantidade valor={20} aoMudar={mudar} />)
    await userEvent.click(screen.getByRole('button', { name: 'Mais' }))
    expect(mudar).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Menos' }))
    expect(mudar).toHaveBeenCalledWith(19)
  })

  it('na lista, menos em 1 tira o item', async () => {
    const tirar = vi.fn()
    render(<Quantidade valor={1} aoMudar={vi.fn()} aoTirar={tirar} produto="Rosa" />)
    await userEvent.click(screen.getByRole('button', { name: 'Menos Rosa' }))
    expect(tirar).toHaveBeenCalledOnce()
  })
})

describe('Foto', () => {
  it('troca pela flor se não abrir e tenta de novo com outra foto', () => {
    const { rerender } = render(<Foto id="a" alt="Rosa" tamanho="pequena" />)
    expect(screen.getByAltText('Rosa')).toHaveAttribute('src', '/midia/a/pequena')
    fireEvent.error(screen.getByAltText('Rosa'))
    expect(screen.queryByAltText('Rosa')).toBeNull()
    rerender(<Foto id="b" alt="Rosa" tamanho="grande" />)
    expect(screen.getByAltText('Rosa')).toHaveAttribute(
      'srcset',
      '/midia/b/pequena 480w, /midia/b/grande 1200w',
    )
  })
})

it('o cartão inteiro é um link com nome, preço e situação', () => {
  render(
    <MemoryRouter>
      <CartaoDeProduto
        produto={{
          id: 7,
          nome: 'Rosa',
          categoria: 'BUQUES',
          precoCentavos: 8990,
          descricao: null,
          tamanho: null,
          cuidados: null,
          fotoId: null,
          emFalta: true,
        }}
      />
    </MemoryRouter>,
  )
  const link = screen.getByRole('link', { name: /Em falta.*Rosa.*89,90/ })
  expect(link).toHaveAttribute('href', '/p/7')
})

describe('Confirmacao', () => {
  function Tela({ aoConfirmar }: { aoConfirmar: () => void }) {
    const [aberta, setAberta] = useState(false)
    return (
      <>
        <Botao onClick={() => setAberta(true)}>Excluir produto</Botao>
        <Confirmacao
          aberta={aberta}
          titulo="Excluir este produto?"
          texto="Ele sai do catálogo."
          acao="Excluir"
          aoConfirmar={aoConfirmar}
          aoVoltar={() => setAberta(false)}
        />
      </>
    )
  }

  it('foca "Voltar", fecha com Esc e devolve o foco', async () => {
    const confirmar = vi.fn()
    render(<Tela aoConfirmar={confirmar} />)
    const abrir = screen.getByRole('button', { name: 'Excluir produto' })
    await userEvent.click(abrir)
    expect(screen.getByRole('alertdialog', { name: 'Excluir este produto?' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Voltar' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('alertdialog')).toBeNull()
    await waitFor(() => expect(abrir).toHaveFocus())
    expect(confirmar).not.toHaveBeenCalled()
  })
})

describe('SairSemSalvar', () => {
  function Formulario({ mudou }: { mudou: boolean }) {
    const navegar = useNavigate()
    return (
      <>
        <h1>Formulário</h1>
        <Link to="/">Sair</Link>
        <button onClick={() => void navegar('/', { state: SEM_PERGUNTAR })}>Salvar</button>
        <button onClick={() => void navegar('/entrar')}>Sessão vencida</button>
        <SairSemSalvar mudou={mudou} />
      </>
    )
  }
  function abrir(mudou = true) {
    const rotas = createMemoryRouter(
      [
        { path: '/', element: <h1>Começo</h1> },
        { path: '/entrar', element: <h1>Entrar</h1> },
        { path: '/novo', element: <Formulario mudou={mudou} /> },
      ],
      { initialEntries: ['/novo'] },
    )
    render(<RouterProvider router={rotas} />)
  }

  it('segura a saída, volta e deixa sair', async () => {
    abrir()
    await userEvent.click(screen.getByRole('link', { name: 'Sair' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Voltar' }))
    expect(screen.getByRole('heading', { name: 'Formulário' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Sair' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sair sem salvar' }))
    expect(await screen.findByRole('heading', { name: 'Começo' })).toBeInTheDocument()
  })

  it.each([
    ['Salvar', 'Começo'],
    ['Sessão vencida', 'Entrar'],
  ])('%s não pergunta', async (botao, destino) => {
    abrir()
    await userEvent.click(screen.getByRole('button', { name: botao }))
    expect(await screen.findByRole('heading', { name: destino })).toBeInTheDocument()
  })

  it('sem mudança não pergunta', async () => {
    abrir(false)
    await userEvent.click(screen.getByRole('link', { name: 'Sair' }))
    expect(await screen.findByRole('heading', { name: 'Começo' })).toBeInTheDocument()
  })
})

describe('EscolhaDeFoto', () => {
  const arquivo = new File(['x'], 'foto.jpg', { type: 'image/jpeg' })
  const reduzida = new Blob(['y'], { type: 'image/jpeg' })
  const mudar = vi.fn()
  const ocupar = vi.fn()

  beforeEach(() => {
    vi.restoreAllMocks()
    mudar.mockReset()
    ocupar.mockReset()
    vi.spyOn(foto, 'reduzirFoto').mockResolvedValue(reduzida)
    URL.createObjectURL = () => 'blob:previa'
    URL.revokeObjectURL = () => undefined
  })

  it('falha de rede: tenta de novo com a mesma foto', async () => {
    const enviar = vi
      .fn<(foto: Blob) => Promise<{ id: string }>>()
      .mockRejectedValueOnce(new ErroSemInternet())
      .mockResolvedValueOnce({ id: 'nova' })
    render(<EscolhaDeFoto fotoId={null} enviar={enviar} aoMudar={mudar} aoOcupar={ocupar} />)
    await userEvent.upload(screen.getByLabelText('Foto do produto'), arquivo)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A foto não foi enviada. Tente de novo.',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Enviar a foto de novo' }))
    await waitFor(() => expect(mudar).toHaveBeenCalledWith('nova'))
    expect(enviar.mock.calls).toEqual([[reduzida], [reduzida]])
    expect(ocupar.mock.calls).toEqual([[true], [false], [true], [false]])
  })

  it('recusada pelo servidor: mostra o motivo e pede outra', async () => {
    const enviar = () =>
      Promise.reject(
        new ErroApi(415, { codigo: 'FOTO_TIPO', mensagem: 'Use uma foto JPG ou PNG.', campos: {} }),
      )
    render(<EscolhaDeFoto fotoId={null} enviar={enviar} aoMudar={mudar} />)
    await userEvent.upload(screen.getByLabelText('Foto do produto'), arquivo)
    expect(await screen.findByRole('alert')).toHaveTextContent('Use uma foto JPG ou PNG.')
    expect(screen.getByLabelText('Foto do produto')).toHaveAccessibleDescription(
      'Use uma foto JPG ou PNG.',
    )
    expect(mudar).not.toHaveBeenCalled()
  })
})

it('SemInternet aparece e some sozinho', () => {
  const conexao = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  render(<SemInternet>Sem internet.</SemInternet>)
  expect(screen.queryByRole('alert')).toBeNull()
  conexao.mockReturnValue(false)
  act(() => void window.dispatchEvent(new Event('offline')))
  expect(screen.getByRole('alert')).toHaveTextContent('Sem internet.')
  conexao.mockReturnValue(true)
  act(() => void window.dispatchEvent(new Event('online')))
  expect(screen.queryByRole('alert')).toBeNull()
})

it('avisar mostra um de cada vez', async () => {
  render(<Avisos />)
  act(() => avisar('Primeiro'))
  expect(await screen.findByText('Primeiro')).toBeInTheDocument()
  act(() => avisar('Segundo'))
  expect(await screen.findByText('Segundo')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByText('Primeiro')).toBeNull())
})

it('ao trocar de tela o h1 recebe o foco, mesmo se chegar depois', async () => {
  window.scrollTo = vi.fn()
  function Tardia() {
    const [pronta, setPronta] = useState(false)
    return pronta ? <h1>Pedidos</h1> : <button onClick={() => setPronta(true)}>Chegou</button>
  }
  function Raiz() {
    useFocoNoTitulo()
    return (
      <>
        <Link to="/pedidos">Ir</Link>
        <Outlet />
      </>
    )
  }
  const rotas = createMemoryRouter([
    {
      path: '/',
      element: <Raiz />,
      children: [{ path: 'pedidos', element: <Tardia /> }],
    },
  ])
  render(<RouterProvider router={rotas} />)
  expect(document.body).toHaveFocus()
  // Clique sem mexer no foco: quem chega é o conteúdo, não um toque da pessoa.
  fireEvent.click(screen.getByRole('link', { name: 'Ir' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Chegou' }))
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Pedidos' })).toHaveFocus())
})
