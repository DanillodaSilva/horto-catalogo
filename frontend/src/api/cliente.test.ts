import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { buscarEu, entrar, sair } from './acesso'
import { configurarAcesso, ErroApi, ErroSemInternet } from './cliente'
import { camposDoErro, mensagemDoErro } from './erros'
import { ErroFoto, medidasReduzidas, reduzirFoto } from './foto'
import { alterarProduto, criarProduto, enviarFotoDeProduto, listarPedidos, listarPedidosNovos, listarProdutos } from './painel'
import { criarPedido } from './publico'

const rede = vi.fn<typeof fetch>()
const acoes = { sessaoTerminou: vi.fn(), lojaSuspensa: vi.fn(), trocarSenha: vi.fn() }

const PRODUTO = {
  nome: 'Vaso',
  categoria: 'VASOS' as const,
  precoCentavos: 100,
  descricao: null,
  tamanho: null,
  cuidados: null,
  fotoId: null,
  ocasioes: [],
  luz: [],
  cor: null,
}

function json(status: number, corpo?: unknown) {
  return new Response(corpo === undefined ? null : JSON.stringify(corpo), { status })
}
function erro(status: number, codigo: string, campos = {}) {
  return json(status, { codigo, mensagem: `mensagem ${codigo}`, campos })
}
function envio(indice: number) {
  const [caminho, opcoes] = rede.mock.calls[indice] ?? []
  return { caminho, opcoes, headers: new Headers(opcoes?.headers) }
}

beforeEach(() => {
  vi.stubGlobal('fetch', rede)
  configurarAcesso(acoes)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
  document.cookie = 'XSRF-TOKEN=; max-age=0'
})

it('lê o CSRF do cookie a cada envio e não manda em leitura', async () => {
  rede.mockImplementation(() => Promise.resolve(json(200, {})))
  document.cookie = 'XSRF-TOKEN=um'
  await criarProduto(PRODUTO)
  document.cookie = 'XSRF-TOKEN=dois'
  await alterarProduto(1, { ...PRODUTO, versao: 3 })
  await listarProdutos()

  expect(envio(0).headers.get('X-XSRF-TOKEN')).toBe('um')
  expect(envio(1).headers.get('X-XSRF-TOKEN')).toBe('dois')
  expect(envio(2).headers.has('X-XSRF-TOKEN')).toBe(false)
  expect(envio(1).opcoes).toMatchObject({ method: 'PUT' })
})

it('CSRF recusado: busca /eu e repete com o cookie novo', async () => {
  document.cookie = 'XSRF-TOKEN=velho'
  rede.mockResolvedValueOnce(erro(403, 'CSRF_INVALIDO'))
  rede.mockImplementationOnce(() => {
    document.cookie = 'XSRF-TOKEN=novo'
    return Promise.resolve(erro(401, 'NAO_AUTENTICADO'))
  })
  rede.mockResolvedValueOnce(json(200, { papel: 'LOJA' }))

  await entrar('dono@exemplo.com', 'x')
  expect(rede).toHaveBeenCalledTimes(3)
  expect(envio(1).caminho).toBe('/api/acesso/eu')
  expect(envio(2).headers.get('X-XSRF-TOKEN')).toBe('novo')
  expect(acoes.sessaoTerminou).not.toHaveBeenCalled()
})

it('CSRF recusado de novo: desiste depois de uma repetição', async () => {
  rede.mockImplementation((caminho) =>
    Promise.resolve(caminho === '/api/acesso/eu' ? json(200, {}) : erro(403, 'CSRF_INVALIDO')),
  )
  await expect(sair()).rejects.toMatchObject({ codigo: 'CSRF_INVALIDO' })
  expect(rede).toHaveBeenCalledTimes(3)
})

it('separa falta de internet de erro do servidor', async () => {
  rede.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await expect(listarProdutos()).rejects.toBeInstanceOf(ErroSemInternet)

  rede.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }))
  await expect(listarProdutos()).rejects.toMatchObject({ status: 502, codigo: 'ERRO_INTERNO' })

  rede.mockResolvedValueOnce(new Response('<html>Entre no wifi</html>', { status: 200 }))
  await expect(listarProdutos()).rejects.toBeInstanceOf(ErroApi)

  rede.mockResolvedValueOnce(new Response(null, { status: 413 }))
  await expect(enviarFotoDeProduto(new Blob(['x']))).rejects.toMatchObject({ codigo: 'CORPO_GRANDE' })
})

it('sessão vencida, suspensa e senha provisória avisam a parte', async () => {
  rede.mockResolvedValueOnce(erro(401, 'NAO_AUTENTICADO'))
  await expect(listarProdutos()).rejects.toBeInstanceOf(ErroApi)
  expect(acoes.sessaoTerminou).toHaveBeenCalledWith('mensagem NAO_AUTENTICADO')

  rede.mockResolvedValueOnce(erro(403, 'LOJA_SUSPENSA'))
  await expect(listarProdutos()).rejects.toBeInstanceOf(ErroApi)
  expect(acoes.lojaSuspensa).toHaveBeenCalledWith('mensagem LOJA_SUSPENSA')

  rede.mockResolvedValueOnce(erro(403, 'TROCAR_SENHA'))
  await expect(listarProdutos()).rejects.toBeInstanceOf(ErroApi)
  expect(acoes.trocarSenha).toHaveBeenCalledOnce()
})

it('na tela de entrar, 401 e suspensa ficam com o formulário', async () => {
  rede.mockResolvedValueOnce(erro(401, 'NAO_AUTENTICADO'))
  expect(await buscarEu()).toBeNull()
  rede.mockResolvedValueOnce(erro(401, 'CREDENCIAIS_INVALIDAS'))
  await expect(entrar('a@exemplo.com', 'x')).rejects.toMatchObject({ status: 401 })
  rede.mockResolvedValueOnce(erro(403, 'LOJA_SUSPENSA'))
  await expect(entrar('a@exemplo.com', 'x')).rejects.toMatchObject({ codigo: 'LOJA_SUSPENSA' })
  expect(acoes.sessaoTerminou).not.toHaveBeenCalled()
  expect(acoes.lojaSuspensa).not.toHaveBeenCalled()
})

it('entrega os campos e os dados do conflito', async () => {
  rede.mockResolvedValueOnce(erro(400, 'VALIDACAO', { nome: 'Escreva o nome do produto.' }))
  const recusado: unknown = await criarProduto(PRODUTO).catch((e: unknown) => e)
  expect(camposDoErro(recusado)).toEqual({ nome: 'Escreva o nome do produto.' })

  rede.mockResolvedValueOnce(
    json(409, { codigo: 'PRECO_MUDOU', mensagem: 'O preço mudou.', campos: {}, dados: { totalCentavos: 1 } }),
  )
  const conflito: unknown = await criarPedido({
    chave: 'c',
    itens: [],
    dataDesejada: '2027-01-12',
    periodo: 'MANHA',
    modalidade: 'RETIRADA',
    clube: null,
    totalVistoCentavos: 2,
  }).catch((e: unknown) => e)
  expect(conflito).toMatchObject({ codigo: 'PRECO_MUDOU', dados: { totalCentavos: 1 } })
})

it('204 e filtros', async () => {
  rede.mockResolvedValueOnce(json(204))
  expect(await sair()).toBeUndefined()
  rede.mockResolvedValueOnce(json(200, {}))
  await listarPedidos({ periodo: '7D', antesDe: 30 })
  expect(envio(1).caminho).toBe('/api/painel/pedidos?periodo=7D&antesDe=30')
})

it('foto vai em multipart, sem Content-Type escrito à mão', async () => {
  rede.mockResolvedValueOnce(json(201, { id: 'x' }))
  await enviarFotoDeProduto(new Blob(['x'], { type: 'image/jpeg' }))
  expect(envio(0).headers.has('Content-Type')).toBe(false)
  const arquivo = (envio(0).opcoes?.body as FormData).get('arquivo')
  expect(arquivo).toMatchObject({ name: 'foto.jpg' })
})

it('escolhe o texto do aviso', () => {
  const servidor = (codigo: 'ERRO_INTERNO' | 'LIMITE_PRODUTOS') =>
    new ErroApi(500, { codigo, mensagem: 'do servidor', campos: {} })
  expect(mensagemDoErro(servidor('ERRO_INTERNO'))).toBe('Não deu para salvar. Tente de novo.')
  expect(mensagemDoErro(servidor('LIMITE_PRODUTOS'))).toBe('do servidor')
  expect(mensagemDoErro(new ErroSemInternet())).toBe(
    'Sem internet. O que você escreveu continua aqui.',
  )
})

it('reduz sem ampliar nem deformar e recusa SVG', async () => {
  expect(medidasReduzidas(4000, 3000, 1600)).toEqual({ largura: 1600, altura: 1200 })
  expect(medidasReduzidas(3000, 4000, 1600)).toEqual({ largura: 1200, altura: 1600 })
  expect(medidasReduzidas(300, 200, 1600)).toEqual({ largura: 300, altura: 200 })
  const svg = new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' })
  await expect(reduzirFoto(svg, 'foto')).rejects.toBeInstanceOf(ErroFoto)
})

it('pedidos novos têm limite próprio, e o erro diz que demorou', async () => {
  const limite = vi.spyOn(AbortSignal, 'timeout')
  rede.mockRejectedValueOnce(new DOMException('x', 'TimeoutError'))
  await expect(listarPedidosNovos()).rejects.toMatchObject({ name: 'ErroSemInternet', demorou: true })
  expect(limite).toHaveBeenLastCalledWith(8_000)
  rede.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await expect(listarProdutos()).rejects.toMatchObject({ demorou: false })
  expect(limite).toHaveBeenLastCalledWith(30_000)
})
