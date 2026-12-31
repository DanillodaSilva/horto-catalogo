import type {
  ClubeEscolhido,
  Datas,
  LojaPublica,
  PedidoCriado,
  ProdutoPublico,
} from '../../api/tipos'
import { valorDoClube } from '../clube/calculo'
import { apagar, comAlvo, gravar, ler } from '../../util/armazenamento'
import { aoMudarEmOutraAba, criarDeposito } from '../comum/deposito'
import { useLoja } from '../comum/useLoja'
import {
  colocar,
  conferir,
  type Envio,
  type ItemDaLista,
  lerLista,
  type ListaGuardada,
  listaVazia,
  mudarQuantidade,
  novaChave,
  type ResultadoDeColocar,
} from '../lista'
import { dataVale, modalidadesDaLoja } from '../pedido'

const CHAVE = 'lista:v1'
// A versão anterior guardava aqui o texto do pedido, com o cartão.
apagar('aba', 'pedido:v1')

const guardada = criarDeposito(lerLista(ler('local', CHAVE)))
// Vencida ou estragada não fica esquecida no aparelho.
if (!guardada.agora().itens.length && !guardada.agora().clube) apagar('local', CHAVE)
aoMudarEmOutraAba(comAlvo(CHAVE), () => guardada.trocar(lerLista(ler('local', CHAVE))))

function trocar(nova: ListaGuardada) {
  guardada.trocar(nova)
  if (nova.itens.length || nova.clube) gravar('local', CHAVE, JSON.stringify(nova))
  else apagar('local', CHAVE)
}

/** Outro conteúdo é outro pedido: a chave muda junto. */
function mudar(mudanca: Partial<ListaGuardada>) {
  trocar({ ...guardada.agora(), ...mudanca, chave: novaChave(), salvaEm: Date.now() })
}

/* ---------- o que mudou na loja desde a última vez ---------- */

export interface AvisosDaSacola {
  /** Frases prontas sobre o que saiu da sacola. */
  saidas: readonly string[]
  dataPerdida: string | null
  modalidadeMudou: boolean
}

const SEM_AVISOS: AvisosDaSacola = { saidas: [], dataPerdida: null, modalidadeMudou: false }
const avisos = criarDeposito(SEM_AVISOS)
export const useAvisosDaSacola = avisos.useValor

const ASSINATURA_SAIU = 'A loja não oferece mais esta assinatura. Ela saiu da sua sacola.'

let datasVistas: Datas | null = null

function conferirEnvio(envio: Envio, loja: LojaPublica) {
  const ofertas = modalidadesDaLoja(loja).map(({ valor }) => valor)
  // Data digitada que nunca valeu não "deixou de valer": fica no campo, com o erro dele.
  const valia = !datasVistas || dataVale(envio.data, datasVistas)
  const perdeuData = envio.data !== '' && valia && !dataVale(envio.data, loja.datas)
  const mudouModalidade = !ofertas.includes(envio.modalidade)
  return {
    envio: {
      ...envio,
      data: perdeuData ? '' : envio.data,
      modalidade: mudouModalidade ? (ofertas[0] ?? envio.modalidade) : envio.modalidade,
    },
    dataPerdida: perdeuData ? envio.data : null,
    modalidadeMudou: mudouModalidade,
  }
}

/**
 * A cada resposta da loja, tira o que não existe mais e guarda o aviso de cada mudança.
 * Preço novo não tira nada: a linha mostra o antigo e o novo.
 */
export function acertarComALoja(loja: LojaPublica) {
  const { itens, clube, envio } = guardada.agora()
  const { sairam } = conferir(itens, loja.produtos)
  const semClube = clube !== null && !valorDoClube(loja.clube, clube.tamanho, clube.ritmo)
  const conferido = envio && conferirEnvio(envio, loja)
  datasVistas = loja.datas

  const saidas = sairam.map(({ nome, motivo }) =>
    motivo === 'EM_FALTA'
      ? `${nome} está em falta e saiu da sua sacola.`
      : `${nome} não está mais no catálogo e saiu da sua sacola.`,
  )
  if (semClube) saidas.push(ASSINATURA_SAIU)
  const mudouEnvio = conferido !== null && (conferido.dataPerdida || conferido.modalidadeMudou)
  if (!saidas.length && !mudouEnvio) return

  const antes = avisos.agora()
  avisos.trocar({
    saidas: [...antes.saidas, ...saidas],
    dataPerdida: conferido?.dataPerdida ?? antes.dataPerdida,
    modalidadeMudou: antes.modalidadeMudou || Boolean(conferido?.modalidadeMudou),
  })
  mudar({
    itens: itens.filter(({ produtoId }) => !sairam.some((item) => item.produtoId === produtoId)),
    clube: semClube ? null : clube,
    envio: conferido ? conferido.envio : null,
  })
}

/** Ao fechar a sacola: o que já foi lido não aparece de novo. */
export function avisosLidos(loja: LojaPublica) {
  avisos.trocar({ ...avisos.agora(), saidas: [] })
  const atual = guardada.agora()
  const { itens, clube } = atual
  const valor = clube && valorDoClube(loja.clube, clube.tamanho, clube.ritmo)
  // Só o preço visto muda, e não o conteúdo: a chave continua.
  trocar({
    ...atual,
    itens: itens.map((item) => {
      const produto = loja.produtos.find(({ id }) => id === item.produtoId)
      return produto ? { ...item, precoVistoCentavos: produto.precoCentavos } : item
    }),
    clube: clube && valor ? { ...clube, vistoCentavos: valor.mensalCentavos } : clube,
  })
}

/* ---------- a sacola ---------- */

export interface EstadoDaSacola {
  chave: string
  itens: readonly ItemDaLista[]
  clube: ClubeEscolhido | null
  envio: Envio
}

/** Soma com o preço que está no catálogo agora. */
export function somar(
  { itens, clube }: Pick<EstadoDaSacola, 'itens' | 'clube'>,
  loja: Pick<LojaPublica, 'clube'> & { produtos: readonly ProdutoPublico[] },
) {
  const { vivos, unidades, totalCentavos } = conferir(itens, loja.produtos)
  const valor = clube && valorDoClube(loja.clube, clube.tamanho, clube.ritmo)
  return {
    vivos,
    clubeCentavos: valor ? valor.mensalCentavos : null,
    unidades: unidades + (valor ? 1 : 0),
    totalCentavos: totalCentavos + (valor ? valor.mensalCentavos : 0),
  }
}

function envioDe(envio: Envio | null, loja: LojaPublica | null): Envio {
  return (
    envio ?? {
      data: loja?.datas.primeira ?? '',
      periodo: '',
      modalidade: (loja && modalidadesDaLoja(loja)[0]?.valor) ?? 'ENTREGA',
    }
  )
}

export function colocarNaSacola(produto: ProdutoPublico, quantidade: number): ResultadoDeColocar {
  const { itens, resultado } = colocar(guardada.agora().itens, produto, quantidade)
  if (resultado !== 'cheia') mudar({ itens })
  return resultado
}

export function mudarQuantidadeNaSacola(produtoId: number, quantidade: number) {
  const { itens } = guardada.agora()
  mudar({
    itens:
      quantidade < 1
        ? itens.filter((item) => item.produtoId !== produtoId)
        : mudarQuantidade(itens, produtoId, quantidade),
  })
}

export function escolherClube(clube: ClubeEscolhido | null) {
  mudar({ clube })
}

export function mudarEnvio(mudanca: Partial<Envio>, loja: LojaPublica | null) {
  if (mudanca.data !== undefined) avisos.trocar({ ...avisos.agora(), dataPerdida: null })
  if (mudanca.modalidade) avisos.trocar({ ...avisos.agora(), modalidadeMudou: false })
  const antes = envioDe(guardada.agora().envio, loja)
  mudar({ envio: { ...antes, ...mudanca } })
}

/** Depois de um 409, que não gravou nada. */
export function descartarChave() {
  mudar({})
}

export function esvaziar() {
  trocar(listaVazia())
  avisos.trocar(SEM_AVISOS)
}

export function sacolaAgora(loja: LojaPublica): EstadoDaSacola {
  const { chave, itens, clube, envio } = guardada.agora()
  return { chave, itens, clube, envio: envioDe(envio, loja) }
}

/** Na prévia, sempre vazia. */
export function useSacola() {
  const { loja, publica, previa } = useLoja()
  const { chave, itens, clube, envio } = guardada.useValor()
  const soma = somar(previa ? { itens: [], clube: null } : { itens, clube }, loja)
  return {
    chave,
    itens,
    clube,
    envio: envioDe(envio, publica),
    ...soma,
    colocar: colocarNaSacola,
    mudarQuantidade: mudarQuantidadeNaSacola,
    escolherClube,
    mudarEnvio: (mudanca: Partial<Envio>) => mudarEnvio(mudanca, publica),
    esvaziar,
  }
}

/* ---------- dados de quem compra: só na memória desta aba ---------- */

export interface DadosDaCompra {
  nome: string
  telefone: string
  outraPessoa: boolean
  nomeRecebe: string
  telefoneRecebe: string
  rua: string
  numero: string
  bairro: string
  cidade: string
  complemento: string
  referencia: string
  cartao: string
}

export const SEM_DADOS: DadosDaCompra = {
  nome: '',
  telefone: '',
  outraPessoa: false,
  nomeRecebe: '',
  telefoneRecebe: '',
  rua: '',
  numero: '',
  bairro: '',
  cidade: '',
  complemento: '',
  referencia: '',
  cartao: '',
}

const dados = criarDeposito(SEM_DADOS)
export const useDadosDaCompra = dados.useValor
export const dadosDaCompra = dados.agora

export function mudarDados(mudanca: Partial<DadosDaCompra>) {
  dados.trocar({ ...dados.agora(), ...mudanca })
}

export interface PedidoFeito {
  numero: PedidoCriado['numero']
  /** Traz endereço e telefone: some ao recarregar. */
  mensagem: string
  fotos: readonly (string | null)[]
  comClube: boolean
}

const feito = criarDeposito<PedidoFeito | null>(null)
export const usePedidoFeito = feito.useValor

/** O servidor gravou: só agora a sacola e os dados de quem comprou somem. */
export function concluirPedido(pedido: PedidoFeito) {
  feito.trocar(pedido)
  dados.trocar(SEM_DADOS)
  esvaziar()
}
