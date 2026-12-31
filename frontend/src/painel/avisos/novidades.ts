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
 * A primeira resposta cala o que já existia. `abertoHaMs`: ela pode ter demorado, então o que chegou
 * com o painel já aberto avisa. A conta parte da hora do servidor: o relógio do aparelho pode errar.
 */
export function oQueAvisar(
  antes: Memoria | null,
  { agora, naoVistos, ultimoId, pedidos }: PedidosNovos,
  abertoHaMs: number,
): Chegada {
  const abriuEm = Date.parse(agora) - abertoHaMs
  const chegaram = pedidos.filter(({ id, criadoEm }) =>
    antes ? id > antes.ultimoId : Date.parse(criadoEm) >= abriuEm,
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
export function criarVigia() {
  const inicio = performance.now()
  let memoria: Memoria | null = null
  return {
    conferir: (novos: PedidosNovos) => {
      const chegada = oQueAvisar(memoria, novos, performance.now() - inicio)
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
  maisNovo: PedidoNovo | null
}

/** Chegou outro com a mensagem aberta: vira uma só. */
export function somarNovidade(aberta: Novidade | null, { quantos, pedidos }: Chegada): Novidade {
  const total = (aberta?.quantos ?? 0) + quantos
  const maisNovo = pedidos[0] ?? null
  return {
    vez: (aberta?.vez ?? 0) + 1,
    quantos: total,
    pedido: total === 1 ? maisNovo : null,
    maisNovo,
  }
}
