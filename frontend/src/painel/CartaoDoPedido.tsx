import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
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
import { useVistoNaTela } from './useVistoNaTela'

const FOTOS_A_MOSTRA = 3
const DESTAQUE_MS = 2_000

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

/** Selo e barra por cima do cartão: ao sumir, nada anda. Ficam na página para sumir aos poucos. */
function MarcaDeNovo({ visto }: { visto: boolean }) {
  const [eraNovo] = useState(!visto)
  return eraNovo || !visto ? (
    <div className="g-marca" data-visto={visto || undefined} aria-hidden="true">
      <span>Novo</span>
    </div>
  ) : null
}

export function CartaoDoPedido({
  pedido,
  comRecebido = false,
  procurado = false,
  destacar = true,
  aoDestacar,
}: {
  pedido: PedidoPainel
  /** Mostra quando o pedido chegou. */
  comRecebido?: boolean
  /** Vem para o meio da tela, com o foco no título. */
  procurado?: boolean
  /** Com um contorno por 2 s. */
  destacar?: boolean
  aoDestacar?: () => void
}) {
  const { numero, status, itens, clube, criadoEm, totalCentavos, visto } = pedido
  const mudar = useStatusDoPedido(pedido)
  const acoes = useRef<HTMLDivElement>(null)
  const tocou = useRef(false)
  const cartao = useRef<HTMLElement>(null)
  const titulo = useRef<HTMLHeadingElement>(null)
  const id = `pedido-${numero}`

  // O botão tocado some: o foco segue no primeiro do mesmo pedido.
  useLayoutEffect(() => {
    if (!tocou.current) return
    tocou.current = false
    acoes.current?.querySelector('button')?.focus()
  }, [status])

  useVistoNaTela(cartao, pedido.id, visto)

  const terminou = useEffectEvent(() => aoDestacar?.())
  useEffect(() => {
    if (!procurado) return
    // Depois de a troca de tela voltar ao alto e focar o h1.
    const ir = setTimeout(() => {
      cartao.current?.scrollIntoView?.({ block: 'center' })
      titulo.current?.focus({ preventScroll: true })
    })
    const fim = setTimeout(terminou, DESTAQUE_MS)
    return () => {
      clearTimeout(ir)
      clearTimeout(fim)
    }
  }, [procurado])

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
    <article ref={cartao} className="g-pedido" aria-labelledby={id}>
      <Fotos itens={itens} />
      <div className="g-pedido-texto">
        <h3 ref={titulo} id={id} tabIndex={-1}>
          {!visto && <span className="sr-only">Novo.</span>}{' '}
          {tituloDoPedido(pedido)}
        </h3>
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
      <MarcaDeNovo visto={visto} />
      {procurado && destacar && <div className="g-destaque" aria-hidden="true" />}
    </article>
  )
}
