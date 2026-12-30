export type Contexto = 'LOJA' | 'PAUSADA' | 'PAINEL' | 'ADMIN' | 'NEUTRO' | 'DESCONHECIDO'
export type DiaSemana = 'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX' | 'SAB' | 'DOM'
export type Categoria = 'BUQUES' | 'ARRANJOS' | 'PLANTAS' | 'VASOS'
export type Modalidade = 'RETIRADA' | 'ENTREGA'
export type StatusPedido = 'ENVIADO' | 'VENDIDO' | 'NAO_VENDEU'
export type StatusLoja = 'ATIVA' | 'PAUSADA'
export type Modelo = 'PETALA' | 'MATA' | 'CORES' | 'TRACO' | 'NOITE' | 'RODA'
export type Letra =
  | 'GILDA' | 'CORMORANT' | 'BELLOTA' | 'ITALIANA' | 'QUICKSAND' | 'POIRET' | 'TILTNEON' | 'SHRIKHAND'
/** Filtro da lista de pedidos do painel. */
export type Periodo = '7D' | '30D' | 'TUDO'
/** Parte do dia que a pessoa escolheu. */
export type PeriodoDoDia = 'MANHA' | 'TARDE'
export type TamanhoFoto = 'pequena' | 'media' | 'grande' | 'logo'
export type Ocasiao = 'AMOR' | 'MAE' | 'ANIVERSARIO' | 'DESCULPA' | 'CASA'
export type Luz = 'SOMBRA' | 'CLARO' | 'MANHA' | 'PLENO'
export type CorDaFlor = 'AMARELO' | 'VERMELHO' | 'AZUL' | 'BRANCO' | 'ROSA'
export type CampoExtra = 'OCASIOES' | 'LUZ' | 'COR'
export type TamanhoDoClube = 'P' | 'M' | 'G'
export type RitmoDoClube = 'SEMANAL' | 'QUINZENAL' | 'MENSAL'

export type CodigoErro =
  | 'VALIDACAO' | 'REQUISICAO_INVALIDA' | 'CREDENCIAIS_INVALIDAS' | 'NAO_AUTENTICADO'
  | 'LOJA_SUSPENSA' | 'TROCAR_SENHA' | 'CSRF_INVALIDO' | 'NAO_ENCONTRADO' | 'METODO_NAO_PERMITIDO'
  | 'VERSAO_DESATUALIZADA' | 'LIMITE_PRODUTOS' | 'LIMITE_ESPACO' | 'ITEM_EM_FALTA' | 'PRECO_MUDOU'
  | 'ASSINATURA_MUDOU' | 'DATA_INVALIDA' | 'MODALIDADE_INDISPONIVEL' | 'CORPO_GRANDE' | 'FOTO_GRANDE'
  | 'FOTO_TIPO' | 'FOTO_INVALIDA' | 'LOGIN_BLOQUEADO' | 'LIMITE_PEDIDOS' | 'LIMITE_FOTOS'
  | 'LOJA_INDISPONIVEL' | 'SERVIDOR_OCUPADO' | 'ERRO_INTERNO'
export interface ErroResposta {
  codigo: CodigoErro; mensagem: string; campos: Record<string, string>; dados?: PedidoConflito
}

export interface Eu {
  papel: 'ADMIN' | 'LOJA'; email: string; trocarSenha: boolean; loja: { nome: string } | null
}

export interface Cores {
  fundo: string; papel: string; faixa: string; botao: string; preco: string; texto: string
  contorno: string; abertura: string
}
export interface Visual {
  modelo: Modelo; cores: Cores; letra: Letra; cantos: number
  capaId: string | null; logoId: string | null
  frase: string; apoio: string | null; sobre: string | null
}
export interface VisualAdmin extends Visual { versao: number }
export type VisualEntrada = VisualAdmin

export interface ProdutoPublico {
  id: number; nome: string; categoria: Categoria; precoCentavos: number
  descricao: string | null; tamanho: string | null; cuidados: string | null
  fotoId: string | null; emFalta: boolean
  ocasioes: Ocasiao[]; luz: Luz[]; cor: CorDaFlor | null
}
export interface Datas { primeiras: string[]; primeira: string; ultima: string; diasSemana: DiaSemana[] }

export interface ClubeTamanho {
  tamanho: TamanhoDoClube; nome: string; apoio: string | null; precoCentavos: number
}
export interface ClubePublico {
  tamanhos: ClubeTamanho[]; descontoSemanal: number; descontoQuinzenal: number
}
export interface LojaPublica {
  nome: string; cidade: string | null; whatsapp: string; endereco: string; visual: Visual
  fazRetirada: boolean; fazEntrega: boolean; datas: Datas; produtos: ProdutoPublico[]
  clube: ClubePublico | null
}

/** `vistoCentavos`: valor por mês que estava na tela. */
export interface ClubeEscolhido { tamanho: TamanhoDoClube; ritmo: RitmoDoClube; vistoCentavos: number }
/** Nunca leva nome, telefone, endereço ou cartão: o servidor recusa campo a mais. */
export interface PedidoEntrada {
  chave: string; itens: { produtoId: number; quantidade: number }[]
  dataDesejada: string; periodo: PeriodoDoDia; modalidade: Modalidade
  clube: ClubeEscolhido | null; totalVistoCentavos: number
}
export interface PedidoItem { nome: string; precoCentavos: number; quantidade: number; subtotalCentavos: number }
export interface PedidoClube { tamanho: TamanhoDoClube; ritmo: RitmoDoClube; nome: string; centavos: number }
export interface PedidoCriado {
  numero: number; itens: PedidoItem[]; totalCentavos: number
  dataDesejada: string; periodo: PeriodoDoDia; modalidade: Modalidade; clube: PedidoClube | null
}
export interface PedidoConflito {
  itens: { produtoId: number; situacao: 'OK' | 'EM_FALTA' | 'INDISPONIVEL'; precoCentavos: number | null }[]
  totalCentavos: number; fazRetirada: boolean; fazEntrega: boolean; datas: Datas
  /** Oferta atual da loja. */
  clube: ClubePublico | null
  /** O que aconteceu com a assinatura pedida; nulo se o pedido não tinha. */
  clubeEscolhido: { situacao: 'OK' | 'INDISPONIVEL'; centavos: number | null } | null
}

export interface ProdutoPainel extends ProdutoPublico { versao: number; criadoEm: string }
export interface ProdutosPainel { produtos: ProdutoPainel[]; limite: number; campoExtra: CampoExtra | null }
export type ProdutoEntrada = Omit<ProdutoPublico, 'id' | 'emFalta'>
export type ProdutoAlteracao = ProdutoEntrada & { versao: number }
export interface PedidoItemPainel extends PedidoItem { fotoId: string | null }
/** `periodo` é nulo nos pedidos anteriores à escolha de manhã ou tarde. */
export interface PedidoPainel extends Omit<PedidoCriado, 'itens' | 'periodo'> {
  /** Só para "Novo" e "Marcar como visto"; na tela e no endereço, o pedido é o `numero`. */
  id: number; visto: boolean
  itens: PedidoItemPainel[]; periodo: PeriodoDoDia | null
  status: StatusPedido; criadoEm: string; statusEm: string
}
export interface PedidoNovo {
  id: number; numero: number; resumo: string; totalCentavos: number
  data: string; periodo: PeriodoDoDia | null; modalidade: Modalidade; criadoEm: string
}
/** `naoVistos` conta todos; `pedidos` traz os 20 mais novos; `agora` é a hora do servidor. */
export interface PedidosNovos { agora: string; naoVistos: number; ultimoId: number; pedidos: PedidoNovo[] }
export interface PedidosPainel {
  resumo: { recebidos: number; vendidos: number; valorVendidoCentavos: number }
  pedidos: PedidoPainel[]; temMais: boolean; existePedido: boolean
}
export interface AgendaPainel {
  mes: string; vendidoCentavos: number; esperando: number; dias: { data: string; pedidos: number }[]
}
export interface ClubePainel extends ClubePublico { ativo: boolean; versao: number }
export type ClubeEntrada = ClubePainel
export interface AtendimentoEntrada {
  diasSemana: DiaSemana[]; antecedenciaDias: number; horaLimite: string
  fazRetirada: boolean; fazEntrega: boolean; versao: number
}
export interface Atendimento extends AtendimentoEntrada { primeiraData: string }
export interface LinkPainel { endereco: string; nome: string; cidade: string | null; fotos: string[] }

export interface HortoDados { nome: string; cidade: string | null; whatsapp: string; email: string }
export interface HortoNovo extends HortoDados { slug: string; modelo: Modelo; cores: Cores }
export type HortoAlteracao = HortoDados & { versao: number }
export interface HortoResumo {
  id: number; slug: string; nome: string; email: string; status: StatusLoja
  endereco: string; visual: Visual; produtos: number; pedidos: number
  pedidosNoMes: number; vendasNoMes: number
}
export interface HortosAdmin {
  resumo: {
    noAr: number; pausados: number; pedidosRecebidos: number; pedidosNoMes: number; vendasNoMes: number
  }
  hortos: HortoResumo[]
}
export interface Dominio {
  dominio: string; status: 'PENDENTE' | 'ATIVO'; verificadoEm: string | null
  registros: { tipo: 'A' | 'CNAME'; nome: string; valor: string }[]
}
export interface HortoDetalhe extends HortoDados {
  id: number; slug: string; status: StatusLoja; versao: number
  enderecoIncluso: string; endereco: string; fazRetirada: boolean; fazEntrega: boolean
  diasSemana: DiaSemana[]; visual: VisualAdmin; dominio: Dominio | null; produtosPrevia: ProdutoPublico[]
}
export interface DominioResposta {
  dominio: Dominio | null; endereco: string
  verificacao: { situacao: 'ATIVO' | 'OUTRO_DESTINO' | 'SEM_REGISTRO' | 'SEM_RESPOSTA'; encontrados: string[] } | null
}
export interface HortoCriado { horto: HortoDetalhe; senhaProvisoria: string }
