import type { CampoExtra as Qual, CorDaFlor, Luz, Ocasiao } from '../api/tipos'
import { Opcoes, OpcoesDeMarcar } from '../componentes/Opcoes'

const OCASIOES: readonly { valor: Ocasiao; rotulo: string }[] = [
  { valor: 'AMOR', rotulo: 'Um amor' },
  { valor: 'MAE', rotulo: 'Minha mãe' },
  { valor: 'ANIVERSARIO', rotulo: 'Um aniversário' },
  { valor: 'DESCULPA', rotulo: 'Pedir desculpa' },
  { valor: 'CASA', rotulo: 'Minha casa' },
]

const LUZES: readonly { valor: Luz; rotulo: string }[] = [
  { valor: 'SOMBRA', rotulo: 'Quase nada de luz' },
  { valor: 'CLARO', rotulo: 'Claro, mas sem sol' },
  { valor: 'MANHA', rotulo: 'Sol de manhã' },
  { valor: 'PLENO', rotulo: 'Sol o dia todo' },
]

const CORES: readonly { valor: CorDaFlor; nome: string; amostra: string }[] = [
  { valor: 'AMARELO', nome: 'Amarelo', amostra: '#ffc62e' },
  { valor: 'VERMELHO', nome: 'Vermelho', amostra: '#c8102e' },
  { valor: 'AZUL', nome: 'Azul', amostra: '#2f3fb4' },
  { valor: 'BRANCO', nome: 'Branco', amostra: '#ffffff' },
  { valor: 'ROSA', nome: 'Rosa', amostra: '#f7a1b8' },
]
const NENHUMA = 'NENHUMA'

const APOIO = 'Ajuda o cliente a achar este produto na sua loja.'

interface Valores {
  ocasioes: Ocasiao[]
  luz: Luz[]
  cor: CorDaFlor | null
}

/** A pergunta a mais do produto. Qual é, quem diz é o servidor. */
export function CampoExtra({
  qual,
  valores,
  erro,
  aoMudar,
}: {
  qual: Qual
  valores: Valores
  erro: string | undefined
  aoMudar: <N extends keyof Valores>(nome: N, valor: Valores[N]) => void
}) {
  if (qual === 'OCASIOES') {
    return (
      <OpcoesDeMarcar
        titulo="Para que momento?"
        opcoes={OCASIOES}
        valores={valores.ocasioes}
        erro={erro}
        apoio={APOIO}
        aoMudar={(novas) => aoMudar('ocasioes', novas)}
      />
    )
  }
  if (qual === 'LUZ') {
    return (
      <OpcoesDeMarcar
        titulo="Quanto de luz?"
        opcoes={LUZES}
        valores={valores.luz}
        erro={erro}
        apoio={APOIO}
        aoMudar={(novas) => aoMudar('luz', novas)}
      />
    )
  }
  return (
    <Opcoes<CorDaFlor | typeof NENHUMA>
      titulo="Qual cor aparece mais?"
      opcoes={[
        ...CORES.map(({ valor, nome, amostra }) => ({
          valor,
          rotulo: (
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-[18px] flex-none rounded-full border border-contorno"
                style={{ backgroundColor: amostra }}
              />
              {nome}
            </span>
          ),
        })),
        { valor: NENHUMA, rotulo: 'Nenhuma dessas' },
      ]}
      valor={valores.cor ?? NENHUMA}
      erro={erro}
      apoio={APOIO}
      aoMudar={(nova) => aoMudar('cor', nova === NENHUMA ? null : nova)}
    />
  )
}
