import { useState } from 'react'
import { chaves } from '../../api/chaves'
import type { Periodo } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Chips } from '../../componentes/Chips'
import { Numeros } from '../../componentes/Numeros'
import { Vazio } from '../../componentes/Vazio'
import { Voltar } from '../../componentes/Voltar'
import { formatarPreco } from '../../util/preco'
import { FraseDosPedidos } from '../FraseDosPedidos'
import { PedidosEmPaginas } from '../PedidosEmPaginas'
import { useProcurado } from '../procurado'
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
  const { procurado, esquecer } = useProcurado()

  function naoAchou() {
    if (periodo !== 'TUDO') return setPeriodo('TUDO')
    avisar('Este pedido não está mais na lista.', 6000)
    void esquecer()
  }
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
        procurado={procurado}
        aoDestacar={() => void esquecer()}
        aoFaltar={naoAchou}
        cabeca={({ resumo }) => (
          <>
            <Numeros
              itens={[
                { valor: resumo.recebidos, rotulo: 'recebidos' },
                { valor: resumo.vendidos, rotulo: 'vendidos' },
                { valor: formatarPreco(resumo.valorVendidoCentavos), rotulo: 'em vendas' },
              ]}
            />
            <FraseDosPedidos />
          </>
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
