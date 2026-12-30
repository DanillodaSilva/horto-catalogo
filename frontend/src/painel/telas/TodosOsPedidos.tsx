import { useState } from 'react'
import { chaves } from '../../api/chaves'
import type { Periodo } from '../../api/tipos'
import { Chips } from '../../componentes/Chips'
import { Numeros } from '../../componentes/Numeros'
import { Vazio } from '../../componentes/Vazio'
import { Voltar } from '../../componentes/Voltar'
import { formatarPreco } from '../../util/preco'
import { PedidosEmPaginas } from '../PedidosEmPaginas'
import { SemPedidos } from '../SemPedidos'
import { useTituloDoPainel } from '../useTituloDoPainel'

const PERIODOS: readonly { valor: Periodo; rotulo: string }[] = [
  { valor: '7D', rotulo: '7 dias' },
  { valor: '30D', rotulo: '30 dias' },
  { valor: 'TUDO', rotulo: 'Tudo' },
]

export function TodosOsPedidos() {
  useTituloDoPainel('Todos os pedidos')
  const [periodo, setPeriodo] = useState<Periodo>('30D')
  return (
    <>
      <Voltar para="/">Pedidos</Voltar>
      <h1>Todos os pedidos</h1>
      <div className="mt-5">
        <Chips rotulo="Período" opcoes={PERIODOS} valor={periodo} aoMudar={setPeriodo} />
      </div>
      <PedidosEmPaginas
        key={periodo}
        chave={chaves.pedidos(periodo)}
        filtro={{ periodo }}
        cabeca={({ resumo }) => (
          <Numeros
            itens={[
              { valor: resumo.recebidos, rotulo: 'recebidos' },
              { valor: resumo.vendidos, rotulo: 'vendidos' },
              { valor: formatarPreco(resumo.valorVendidoCentavos), rotulo: 'em vendas' },
            ]}
          />
        )}
        vazio={({ existePedido }) =>
          existePedido ? <Vazio texto="Nenhum pedido neste período." /> : <SemPedidos />
        }
      />
      <p className="mt-6 text-apoio text-suave">
        Os dados de quem comprou estão na conversa do WhatsApp.
      </p>
    </>
  )
}
