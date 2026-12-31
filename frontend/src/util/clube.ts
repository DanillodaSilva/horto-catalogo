import type { ClubePublico, RitmoDoClube, TamanhoDoClube } from '../api/tipos'

/** Na ordem da tela. `entregas` por mês. */
export const RITMOS: readonly { valor: RitmoDoClube; rotulo: string; entregas: 1 | 2 | 4 }[] = [
  { valor: 'SEMANAL', rotulo: 'Toda semana', entregas: 4 },
  { valor: 'QUINZENAL', rotulo: 'A cada 15 dias', entregas: 2 },
  { valor: 'MENSAL', rotulo: 'Todo mês', entregas: 1 },
]

/** Preço de uma entrega com o desconto, com meio centavo para cima. É a mesma conta do servidor. */
export function calcularClube(precoCentavos: number, desconto: number) {
  return { entregaCentavos: Math.floor((precoCentavos * (100 - desconto) + 50) / 100) }
}

/** Nulo quando a loja não oferece aquele tamanho. */
export function valorDoClube(
  clube: ClubePublico | null,
  tamanho: TamanhoDoClube,
  ritmo: RitmoDoClube,
) {
  const escolhido = clube?.tamanhos.find((opcao) => opcao.tamanho === tamanho)
  const entregas = RITMOS.find(({ valor }) => valor === ritmo)?.entregas
  if (!clube || !escolhido || !entregas) return null
  const desconto =
    ritmo === 'SEMANAL'
      ? clube.descontoSemanal
      : ritmo === 'QUINZENAL'
        ? clube.descontoQuinzenal
        : 0
  const { entregaCentavos } = calcularClube(escolhido.precoCentavos, desconto)
  return { entregaCentavos, entregas, mensalCentavos: entregaCentavos * entregas }
}

/** "Assinatura média, toda semana". */
export function nomeDaAssinatura({ nome, ritmo }: { nome: string; ritmo: RitmoDoClube }) {
  const quando = RITMOS.find(({ valor }) => valor === ritmo)?.rotulo ?? ''
  const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1)
  return `Assinatura ${minuscula(nome)}, ${minuscula(quando)}`
}
