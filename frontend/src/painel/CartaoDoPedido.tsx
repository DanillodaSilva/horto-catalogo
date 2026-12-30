import { useLayoutEffect, useRef } from 'react'
import type { PedidoPainel, StatusPedido } from '../api/tipos'
import { avisar } from '../componentes/avisar'
import { Botao } from '../componentes/Botao'
import { Foto } from '../componentes/Foto'
import { Preco } from '../componentes/Preco'
import { Selo } from '../componentes/Selo'
import { nomeDaAssinatura } from '../util/clube'
import { formatarInstante } from '../util/datas'
import { formatarPreco } from '../util/preco'
import { toqueRepetido } from './consultas'
import { combinado, tituloDoPedido, useStatusDoPedido } from './pedidos'

const FOTOS_A_MOSTRA = 3

function Fotos({ itens }: Pick<PedidoPainel, 'itens'>) {
  const sobra = itens.length - FOTOS_A_MOSTRA
  // Pedido só de assinatura: uma, com o desenho.
  const fotos = itens.length ? itens.slice(0, FOTOS_A_MOSTRA) : [{ fotoId: null }]
  return (
    <div className="g-fotos" aria-hidden="true">
      {fotos.map(({ fotoId }, indice) => (
        <Foto key={indice} id={fotoId} alt="" tamanho="pequena" />
      ))}
      {sobra > 0 && <b>+{sobra}</b>}
    </div>
  )
}

export function CartaoDoPedido({
  pedido,
  comRecebido = false,
}: {
  pedido: PedidoPainel
  /** Mostra quando o pedido chegou. */
  comRecebido?: boolean
}) {
  const { numero, status, itens, clube, criadoEm, totalCentavos } = pedido
  const mudar = useStatusDoPedido(pedido)
  const acoes = useRef<HTMLDivElement>(null)
  const tocou = useRef(false)
  const id = `pedido-${numero}`

  // O botão tocado some: o foco segue no primeiro do mesmo pedido.
  useLayoutEffect(() => {
    if (!tocou.current) return
    tocou.current = false
    acoes.current?.querySelector('button')?.focus()
  }, [status])

  const botao = (novo: StatusPedido, texto: string, variante: 'cheio' | 'contorno') => (
    <Botao
      variante={variante}
      aria-describedby={id}
      onClick={(evento) => {
        if (toqueRepetido(evento)) return
        tocou.current = true
        void mudar(novo)
        if (novo === 'VENDIDO') avisar(`Mais ${formatarPreco(totalCentavos)} no mês`)
      }}
    >
      {texto}
    </Botao>
  )

  return (
    <article className="g-pedido" aria-labelledby={id}>
      <Fotos itens={itens} />
      <div className="g-pedido-texto">
        <h3 id={id}>{tituloDoPedido(pedido)}</h3>
        {clube && itens.length > 0 && <p className="font-bold">{nomeDaAssinatura(clube)}</p>}
        <p className="text-suave">
          Pedido {numero}. {combinado(pedido)}
        </p>
        {comRecebido && (
          <p className="text-apoio text-suave">Recebido em {formatarInstante(criadoEm)}</p>
        )}
      </div>
      <p className="g-pedido-valor">
        <Preco centavos={totalCentavos} />
      </p>
      <div ref={acoes} className="g-pedido-acoes">
        {status === 'ENVIADO' ? (
          <>
            {botao('VENDIDO', 'Vendi', 'cheio')}
            {botao('NAO_VENDEU', 'Não vendeu', 'contorno')}
          </>
        ) : (
          <>
            <Selo tom={status === 'VENDIDO' ? 'normal' : 'neutro'}>
              {status === 'VENDIDO' ? 'Vendido' : 'Não vendeu'}
            </Selo>
            {botao('ENVIADO', 'Desfazer', 'contorno')}
          </>
        )}
      </div>
    </article>
  )
}
