export type Contexto = 'LOJA' | 'PAUSADA' | 'PAINEL' | 'ADMIN' | 'NEUTRO' | 'DESCONHECIDO'
export type DiaSemana = 'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX' | 'SAB' | 'DOM'
export type Categoria = 'BUQUES' | 'ARRANJOS' | 'PLANTAS' | 'VASOS'
export type Modalidade = 'RETIRADA' | 'ENTREGA'
export type StatusPedido = 'ENVIADO' | 'VENDIDO' | 'NAO_VENDEU'
export type StatusLoja = 'ATIVA' | 'PAUSADA'
export type Modelo = 'CAPA' | 'VITRINE' | 'REVISTA'
export type Letra = 'GILDA' | 'CORMORANT' | 'BELLOTA' | 'ITALIANA' | 'QUICKSAND'
export type Periodo = '7D' | '30D' | 'TUDO'
export type TamanhoFoto = 'pequena' | 'grande' | 'logo'

export type CodigoErro =
  | 'VALIDACAO' | 'REQUISICAO_INVALIDA' | 'CREDENCIAIS_INVALIDAS' | 'NAO_AUTENTICADO'
  | 'LOJA_SUSPENSA' | 'TROCAR_SENHA' | 'CSRF_INVALIDO' | 'NAO_ENCONTRADO' | 'METODO_NAO_PERMITIDO'
  | 'VERSAO_DESATUALIZADA' | 'LIMITE_PRODUTOS' | 'LIMITE_ESPACO' | 'ITEM_EM_FALTA' | 'PRECO_MUDOU'
  | 'DATA_INVALIDA' | 'MODALIDADE_INDISPONIVEL' | 'CORPO_GRANDE' | 'FOTO_GRANDE' | 'FOTO_TIPO'
  | 'FOTO_INVALIDA' | 'LOGIN_BLOQUEADO' | 'LIMITE_PEDIDOS' | 'LIMITE_FOTOS' | 'LOJA_INDISPONIVEL'
  | 'SERVIDOR_OCUPADO' | 'ERRO_INTERNO'
export interface ErroResposta {
  codigo: CodigoErro; mensagem: string; campos: Record<string, string>; dados?: PedidoConflito
}

export interface Eu {
  papel: 'ADMIN' | 'LOJA'; email: string; trocarSenha: boolean; loja: { nome: string } | null
}

export interface Cores {
  fundo: string; papel: string; faixa: string; botao: string; preco: string; texto: string; contorno: string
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
}
export interface Datas { primeiras: string[]; primeira: string; ultima: string; diasSemana: DiaSemana[] }
export interface LojaPublica {
  nome: string; cidade: string | null; whatsapp: string; endereco: string; visual: Visual
  fazRetirada: boolean; fazEntrega: boolean; datas: Datas; produtos: ProdutoPublico[]
}

export interface PedidoEntrada {
  chave: string; itens: { produtoId: number; quantidade: number }[]
  dataDesejada: string; modalidade: Modalidade; totalVistoCentavos: number
}
export interface PedidoItem { nome: string; precoCentavos: number; quantidade: number; subtotalCentavos: number }
export interface PedidoCriado {
  numero: number; itens: PedidoItem[]; totalCentavos: number; dataDesejada: string; modalidade: Modalidade
}
export interface PedidoConflito {
  itens: { produtoId: number; situacao: 'OK' | 'EM_FALTA' | 'INDISPONIVEL'; precoCentavos: number | null }[]
  totalCentavos: number; fazRetirada: boolean; fazEntrega: boolean; datas: Datas
}

export interface ProdutoPainel extends ProdutoPublico { versao: number; criadoEm: string }
export type ProdutoEntrada = Omit<ProdutoPublico, 'id' | 'emFalta'>
export type ProdutoAlteracao = ProdutoEntrada & { versao: number }
export interface PedidoPainel extends PedidoCriado { status: StatusPedido; criadoEm: string; statusEm: string }
export interface PedidosPainel {
  resumo: { recebidos: number; vendidos: number; valorVendidoCentavos: number }
  pedidos: PedidoPainel[]; temMais: boolean; existePedido: boolean
}
export interface AtendimentoEntrada {
  diasSemana: DiaSemana[]; antecedenciaDias: number; horaLimite: string
  fazRetirada: boolean; fazEntrega: boolean; versao: number
}
export interface Atendimento extends AtendimentoEntrada { primeiraData: string }
export interface LinkPainel {
  endereco: string; nome: string; cidade: string | null; frase: string; visual: Visual; fotos: string[]
}

export interface HortoDados { nome: string; cidade: string | null; whatsapp: string; email: string }
export interface HortoNovo extends HortoDados { slug: string; modelo: Modelo; cores: Cores }
export type HortoAlteracao = HortoDados & { versao: number }
export interface HortoResumo {
  id: number; slug: string; nome: string; email: string; status: StatusLoja
  endereco: string; visual: Visual; produtos: number; pedidos: number
}
export interface HortosAdmin {
  resumo: { noAr: number; pausados: number; pedidosRecebidos: number }; hortos: HortoResumo[]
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
