import type { PedidoNovo, PedidosNovos } from '../../api/tipos'

/** O que a aba já sabia na consulta anterior. */
export interface Memoria {
  /** Maior id da loja que a aba já conhece. Avisa só o que veio depois dele. */
  ultimoId: number
  naoVistos: number
}

export interface Chegada {
  memoria: Memoria
  /** Entrou pedido na loja, mesmo que já visto em outro aparelho: as listas estão velhas. */
  mudou: boolean
  /** Os que merecem aviso, do mais novo ao mais antigo. O servidor manda até 20. */
  pedidos: PedidoNovo[]
  /** Pode passar de `pedidos.length`. */
  quantos: number
}

/**
 * Compara a resposta com o que a aba já sabia. O id só cresce dentro da loja, então o maior já
 * conhecido basta: pedido antigo que aparece quando sobra lugar entre os 20 não avisa de novo.
 *
 * A primeira resposta é calada. `desde`: ela demorou porque as anteriores falharam, então o que
 * chegou com o painel já aberto, a partir desse instante, também avisa.
 */
export function oQueAvisar(
  antes: Memoria | null,
  { naoVistos, ultimoId, pedidos }: PedidosNovos,
  desde: number | null = null,
): Chegada {
  const chegaram = pedidos.filter(({ id, criadoEm }) =>
    antes ? id > antes.ultimoId : desde !== null && Date.parse(criadoEm) >= desde,
  )
  let quantos = chegaram.length
  // Os 20 são todos novos: podem ser mais. A diferença nunca conta a mais.
  if (antes && quantos === pedidos.length) quantos = Math.max(quantos, naoVistos - antes.naoVistos)
  const memoria = {
    ultimoId: Math.max(antes?.ultimoId ?? 0, ultimoId, ...pedidos.map(({ id }) => id)),
    naoVistos,
  }
  return {
    memoria,
    mudou: antes ? memoria.ultimoId > antes.ultimoId : chegaram.length > 0,
    pedidos: chegaram,
    quantos: chegaram.length ? quantos : 0,
  }
}

/** Guarda a memória de uma aba, do entrar ao sair. */
export function criarVigia(abertaEm: number) {
  let memoria: Memoria | null = null
  let falhou = false
  return {
    falhou: () => {
      falhou = true
    },
    conferir: (novos: PedidosNovos) => {
      const chegada = oQueAvisar(memoria, novos, falhou ? abertaEm : null)
      memoria = chegada.memoria
      return chegada
    },
  }
}

export const FALHAS_PARA_AVISAR = 3

/** 20 s; depois da terceira falha seguida, 20, 40 e no máximo 60. */
export function intervaloMs(falhas: number) {
  return 20_000 * Math.min(3, Math.max(1, falhas - FALHAS_PARA_AVISAR + 1))
}

/** Tira do sino. A mesma resposta se nenhum estava nele. */
export function semOsVistos(novos: PedidosNovos, vistos: ReadonlySet<number>): PedidosNovos {
  const pedidos = novos.pedidos.filter(({ id }) => !vistos.has(id))
  const sairam = novos.pedidos.length - pedidos.length
  return sairam ? { ...novos, pedidos, naoVistos: novos.naoVistos - sairam } : novos
}

/** A mensagem na tela. `pedido`: quando é um só. `vez` muda a cada chegada. */
export interface Novidade {
  vez: number
  quantos: number
  pedido: PedidoNovo | null
}

/** Chegou outro com a mensagem aberta: vira uma só. */
export function somarNovidade(aberta: Novidade | null, { quantos, pedidos }: Chegada): Novidade {
  const total = (aberta?.quantos ?? 0) + quantos
  return { vez: (aberta?.vez ?? 0) + 1, quantos: total, pedido: total === 1 ? (pedidos[0] ?? null) : null }
}
