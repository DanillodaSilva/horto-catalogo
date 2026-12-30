import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { chaves } from '../../api/chaves'
import { ErroApi } from '../../api/cliente'
import { criarPedido } from '../../api/publico'
import type { LojaPublica, PedidoConflito } from '../../api/tipos'
import { formatarPreco } from '../../util/preco'
import { BotaoDaLoja } from '../comum/Botao'
import { FotoDaLoja } from '../comum/FotoDaLoja'
import { Janela } from '../comum/Janela'
import { Quantidade } from '../comum/Quantidade'
import { useLoja } from '../comum/useLoja'
import { aplicarConflito } from '../pedido'
import { Conferir } from './Conferir'
import { Entrega } from './Entrega'
import { montarEntrada, passoDoConflito, pedidoParaConferir, textoDaFalha } from './enviar'
import {
  acertarComALoja,
  avisosLidos,
  concluirPedido,
  dadosDaCompra,
  descartarChave,
  sacolaAgora,
  useAvisosDaSacola,
  useDadosDaCompra,
  useSacola,
} from './estado'
import { descreverClube, montar } from './mensagem'
import { type CampoDaCompra, type ErrosDaCompra, validar } from './validacao'

type Passo = 'itens' | 'entrega' | 'conferir'
const TITULOS: Record<Passo, string> = {
  itens: 'Sacola',
  entrega: 'Entrega',
  conferir: 'Seu pedido',
}
/** Mais novo que isso, o catálogo acabou de chegar: não busca de novo ao abrir a sacola. */
const RECENTE_MS = 5000

function Itens({
  loja,
  totalMudou,
  aoSeguir,
  aoFechar,
}: {
  loja: LojaPublica
  totalMudou: boolean
  aoSeguir(): void
  aoFechar(): void
}) {
  const { vivos, clube, clubeCentavos, totalCentavos, mudarQuantidade, escolherClube } = useSacola()
  const { saidas } = useAvisosDaSacola()
  const corpo = useRef<HTMLDivElement>(null)
  const aviso = useRef<HTMLParagraphElement>(null)
  const focarLinha = useRef<number | null>(null)
  const linhas = vivos.length + (clubeCentavos === null ? 0 : 1)

  useEffect(() => {
    if (totalMudou) aviso.current?.focus()
  }, [totalMudou])

  // A linha tirada leva o foco junto: ele vai para a que ocupou o lugar, ou para o título.
  useEffect(() => {
    if (focarLinha.current === null) return
    const linha = corpo.current?.querySelectorAll('.sacola-itens > li')[focarLinha.current]
    focarLinha.current = null
    const alvo =
      linha?.querySelector('button') ?? corpo.current?.closest('dialog')?.querySelector('h2')
    alvo?.focus()
  }, [linhas])

  const saiu = saidas.map((texto) => (
    <p key={texto} className="atencao" role="status">
      {texto}
    </p>
  ))
  if (!linhas) {
    return (
      <div ref={corpo} className="passo">
        {saiu}
        <p>Sua sacola está vazia. Que tal começar pelas flores da estação?</p>
        <BotaoDaLoja onClick={aoFechar}>Ver flores</BotaoDaLoja>
      </div>
    )
  }

  const tamanho = loja.clube?.tamanhos.find((opcao) => opcao.tamanho === clube?.tamanho)
  const fotoDoClube = loja.produtos.find(({ fotoId }) => fotoId)?.fotoId ?? null
  return (
    <div ref={corpo} className="passo">
      {saiu}
      <ul className="sacola-itens">
        {vivos.map(({ item, produto }, indice) => (
          <li key={produto.id}>
            <span className="sacola-foto">
              <FotoDaLoja id={produto.fotoId} sizes="84px" tamanhoDaFlor={34} />
            </span>
            <div>
              <strong className="sacola-nome">{produto.nome}</strong>
              <Quantidade
                valor={item.quantidade}
                produto={produto.nome}
                aoMudar={(quantidade) => mudarQuantidade(produto.id, quantidade)}
                aoTirar={() => {
                  focarLinha.current = indice
                  mudarQuantidade(produto.id, 0)
                }}
              />
            </div>
            <b>{formatarPreco(produto.precoCentavos * item.quantidade)}</b>
            {item.precoVistoCentavos !== produto.precoCentavos && (
              <p className="atencao" role="status">
                O preço mudou de {formatarPreco(item.precoVistoCentavos)} para{' '}
                {formatarPreco(produto.precoCentavos)}.
              </p>
            )}
          </li>
        ))}
        {clube && tamanho && clubeCentavos !== null && (
          <li key="clube">
            <span className="sacola-foto">
              <FotoDaLoja id={fotoDoClube} sizes="84px" tamanhoDaFlor={34} />
            </span>
            <div>
              <strong className="sacola-nome">
                {descreverClube({ nome: tamanho.nome, ritmo: clube.ritmo })}
              </strong>
              <button
                type="button"
                className="tirar"
                aria-label={`Tirar: Assinatura ${tamanho.nome}`}
                onClick={() => {
                  focarLinha.current = vivos.length
                  escolherClube(null)
                }}
              >
                Tirar
              </button>
            </div>
            <b>{formatarPreco(clubeCentavos)}</b>
            {clube.vistoCentavos !== clubeCentavos && (
              <p className="atencao" role="status">
                A assinatura mudou de {formatarPreco(clube.vistoCentavos)} para{' '}
                {formatarPreco(clubeCentavos)} por mês.
              </p>
            )}
          </li>
        )}
      </ul>
      <p className="soma">
        Total <b>{formatarPreco(totalCentavos)}</b>
      </p>
      <p className="nota">A taxa de entrega é combinada com a loja.</p>
      {totalMudou && (
        <p ref={aviso} className="atencao" tabIndex={-1}>
          O total agora é {formatarPreco(totalCentavos)}. Confira e envie de novo.
        </p>
      )}
      <BotaoDaLoja onClick={aoSeguir}>Preencher entrega</BotaoDaLoja>
    </div>
  )
}

export function Sacola({
  aoFechar,
  aoConcluir,
}: {
  aoFechar(): void
  /** O servidor gravou: hora da cena de compra. */
  aoConcluir(): void
}) {
  const consultas = useQueryClient()
  const { publica: loja } = useLoja()
  const sacola = useSacola()
  const dados = useDadosDaCompra()
  const [passo, setPasso] = useState<Passo>('itens')
  const [erros, setErros] = useState<ErrosDaCompra>({})
  const [tentativa, setTentativa] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [falha, setFalha] = useState<string | null>(null)
  const [totalMudou, setTotalMudou] = useState(false)

  useEffect(() => {
    const atualizadaEm = consultas.getQueryState(chaves.loja)?.dataUpdatedAt ?? 0
    if (Date.now() - atualizadaEm > RECENTE_MS) {
      void consultas.invalidateQueries({ queryKey: chaves.loja })
    }
  }, [consultas])

  if (!loja) return null

  /** Falso, com o foco no primeiro campo, se algo falta ou deixou de valer. */
  function entregaCerta(atual: LojaPublica) {
    const novos = validar(dadosDaCompra(), sacolaAgora(atual).envio, atual)
    setErros(novos)
    if (!Object.keys(novos).length) return true
    setPasso('entrega')
    setTentativa((vezes) => vezes + 1)
    return false
  }

  function mexer(campo: CampoDaCompra) {
    if (erros[campo]) setErros({ ...erros, [campo]: undefined })
  }

  async function enviar(atual: LojaPublica) {
    // Os dados podem ter mudado em outra aba, ou a loja, com esta tela aberta.
    if (!entregaCerta(atual)) return
    const enviada = sacolaAgora(atual)
    const entrada = montarEntrada(enviada, atual)
    if (!entrada || (!entrada.itens.length && !entrada.clube)) {
      setPasso('itens')
      return
    }
    const fotos = enviada.itens.map(({ fotoId }) => fotoId)
    setOcupado(true)
    setFalha(null)
    setTotalMudou(false)
    try {
      const pedido = await criarPedido(entrada)
      concluirPedido({
        numero: pedido.numero,
        mensagem: montar(atual.nome, pedido, dadosDaCompra()).texto,
        fotos,
        comClube: pedido.clube !== null,
      })
      aoConcluir()
    } catch (erro) {
      setOcupado(false)
      if (erro instanceof ErroApi && erro.dados) {
        await mostrarConflito(atual, erro.dados)
        return
      }
      setFalha(textoDaFalha(erro))
      // Loja pausada no meio do caminho: a nova busca troca a tela inteira.
      if (erro instanceof ErroApi && erro.codigo === 'LOJA_INDISPONIVEL') {
        void consultas.invalidateQueries({ queryKey: chaves.loja })
      }
    }
  }

  async function mostrarConflito(antes: LojaPublica, conflito: PedidoConflito) {
    descartarChave()
    // Uma busca antiga ainda a caminho traria de volta os valores velhos.
    await consultas.cancelQueries({ queryKey: chaves.loja })
    const depois = aplicarConflito(consultas.getQueryData(chaves.loja) ?? antes, conflito)
    const destino = passoDoConflito(sacolaAgora(antes), antes, depois, conflito)
    // Os avisos nascem junto com os valores novos, antes de a tela mudar.
    acertarComALoja(depois)
    consultas.setQueryData<LojaPublica>(chaves.loja, depois)
    setTotalMudou(destino === 'itens')
    setPasso(destino)
    if (destino === 'entrega') entregaCerta(depois)
  }

  function fechar() {
    if (loja) avisosLidos(loja)
    aoFechar()
  }

  const conferida = passo === 'conferir' ? sacolaAgora(loja) : null
  const mensagem = conferida && montar(loja.nome, pedidoParaConferir(conferida, loja), dados)
  // Se tudo saiu da sacola enquanto a pessoa preenchia, não há o que enviar.
  const mostrado = sacola.unidades > 0 || ocupado ? passo : 'itens'
  return (
    <Janela aberta lado="direita" titulo={TITULOS[mostrado]} aoFechar={fechar}>
      {mostrado === 'itens' && (
        <Itens
          loja={loja}
          totalMudou={totalMudou}
          aoSeguir={() => {
            setTotalMudou(false)
            setPasso('entrega')
          }}
          aoFechar={fechar}
        />
      )}
      {mostrado === 'entrega' && (
        <Entrega
          loja={loja}
          erros={erros}
          tentativa={tentativa}
          aoMexer={mexer}
          aoConferir={() => {
            setFalha(null)
            if (entregaCerta(loja)) setPasso('conferir')
          }}
          aoVoltar={() => setPasso('itens')}
        />
      )}
      {mostrado === 'conferir' && mensagem && (
        <Conferir
          mensagem={mensagem.texto}
          cartaoCortado={mensagem.cartaoCortado}
          ocupado={ocupado}
          erro={falha}
          aoEnviar={() => void enviar(loja)}
          aoVoltar={() => setPasso('entrega')}
        />
      )}
    </Janela>
  )
}
