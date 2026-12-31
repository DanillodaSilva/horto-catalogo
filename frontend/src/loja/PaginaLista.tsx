import { useQueryClient } from '@tanstack/react-query'
import { MessageCircle } from 'lucide-react'
import { type SyntheticEvent, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { chaves } from '../api/chaves'
import { ErroApi, ErroSemInternet } from '../api/cliente'
import { criarPedido } from '../api/publico'
import type { LojaPublica, PedidoConflito } from '../api/tipos'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { Area, Campo } from '../componentes/Campo'
import { caixa, duas } from '../componentes/estilos'
import { LinhaDeItem } from '../componentes/LinhaDeItem'
import { Opcoes } from '../componentes/Opcoes'
import { Quantidade } from '../componentes/Quantidade'
import { Soma } from '../componentes/Soma'
import { Vazio } from '../componentes/Vazio'
import { Voltar } from '../componentes/Voltar'
import { dataComSemana, diaEMes, semanaCurta } from '../util/datas'
import { formatarPreco } from '../util/preco'
import { useTitulo } from '../util/titulo'
import { linkDoWhatsapp } from '../util/whatsapp'
import {
  comRegrasNovas,
  type Formulario,
  formularioInicial,
  paraRascunho,
  regrasMudaram,
} from './formulario'
import {
  chaveDoEnvio,
  concluirPedido,
  descartarChave,
  guardarRascunho,
  itensAgora,
  trocarItens,
  useItens,
} from './guardado'
import { irPara } from './irPara'
import { conferir, type ItemQueSaiu, mudarQuantidade } from './lista'
import { VerAsFlores } from './partes'
import { aplicarConflito, dataVale, erroDaData, modalidadesDaLoja, montarMensagem } from './pedido'

const LIMITE_DO_CARTAO = 200
const OUTRA = 'OUTRA'
/** Mais novo que isso, o catálogo acabou de chegar: não busca de novo ao abrir a tela. */
const RECENTE_MS = 5000

function textoDoErro(erro: unknown) {
  if (erro instanceof ErroSemInternet) return 'Sem internet. Sua lista está guardada.'
  if (erro instanceof ErroApi && erro.status === 429) {
    return 'Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo.'
  }
  return 'Não deu para enviar. Tente de novo.'
}

/** Qual aviso recebe o foco depois de um 409. */
function avisoPrincipal(conflito: PedidoConflito, loja: LojaPublica, data: string) {
  const vivos = conflito.itens.filter(({ situacao }) => situacao === 'OK')
  const mudouPreco = vivos.some(
    ({ produtoId, precoCentavos }) =>
      loja.produtos.find(({ id }) => id === produtoId)?.precoCentavos !== precoCentavos,
  )
  if (vivos.length && mudouPreco) return 'total'
  if (vivos.length < conflito.itens.length) return 'saiu'
  if (!dataVale(data, conflito.datas)) return 'data'
  if (conflito.fazRetirada !== loja.fazRetirada || conflito.fazEntrega !== loja.fazEntrega) {
    return 'modalidade'
  }
  return 'total'
}

export function PaginaLista({ loja }: { loja: LojaPublica }) {
  const consultas = useQueryClient()
  const navegar = useNavigate()
  const itens = useItens()
  const { vivos, sairam, totalCentavos } = conferir(itens, loja.produtos)

  const [avisosDeSaida, setAvisosDeSaida] = useState<ItemQueSaiu[]>([])
  const [formulario, setFormulario] = useState(() => formularioInicial(loja))
  const [erroData, setErroData] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState<string | null>(null)
  const [totalMudou, setTotalMudou] = useState(false)

  const tela = useRef<HTMLElement>(null)
  /** Seletor do que deve receber o foco assim que aparecer. */
  const focar = useRef<string | null>(null)

  useTitulo('Minha lista', loja.nome)

  // Ajustes durante a renderização: nada muda na tela sem o aviso junto.
  const novosAvisos = sairam.filter(
    ({ produtoId }) => !avisosDeSaida.some((aviso) => aviso.produtoId === produtoId),
  )
  if (novosAvisos.length) setAvisosDeSaida([...avisosDeSaida, ...novosAvisos])
  if (regrasMudaram(formulario, loja)) setFormulario(comRegrasNovas(formulario, loja))

  useEffect(() => {
    const fora = conferir(itens, loja.produtos).sairam.map(({ produtoId }) => produtoId)
    if (fora.length) trocarItens(itens.filter(({ produtoId }) => !fora.includes(produtoId)))
  }, [itens, loja.produtos])

  useEffect(() => {
    if (!enviando) guardarRascunho(paraRascunho(formulario))
  }, [formulario, enviando])

  useEffect(() => {
    const atualizadaEm = consultas.getQueryState(chaves.loja)?.dataUpdatedAt ?? 0
    if (Date.now() - atualizadaEm > RECENTE_MS) {
      void consultas.invalidateQueries({ queryKey: chaves.loja })
    }
  }, [consultas])

  useEffect(() => {
    if (!focar.current) return
    const alvo = tela.current?.querySelector<HTMLElement>(focar.current)
    if (!alvo) return
    focar.current = null
    if (alvo.tagName === 'H1') alvo.tabIndex = -1
    alvo.focus()
  })

  const { data, outraData, modalidade, cartao, dataPerdida, modalidadeMudou } = formulario
  const { primeiras, primeira, ultima } = loja.datas

  function mudar(mudanca: Partial<Formulario>) {
    if (!enviando) setFormulario({ ...formulario, ...mudanca })
  }

  function mudarData(mudanca: Pick<Formulario, 'data' | 'outraData'>) {
    setErroData(null)
    mudar({ ...mudanca, dataPerdida: null })
  }

  function tirar(produtoId: number) {
    if (enviando) return
    const indice = vivos.findIndex(({ item }) => item.produtoId === produtoId)
    trocarItens(itensAgora().filter((item) => item.produtoId !== produtoId))
    // O próximo item, que passa a ocupar este lugar. Se era o último, o título.
    focar.current = indice < vivos.length - 1 ? `li:nth-child(${indice + 1}) a` : 'h1'
  }

  async function enviar(evento: SyntheticEvent) {
    evento.preventDefault()
    if (enviando) return
    setErroEnvio(null)
    setTotalMudou(false)
    const erro = erroDaData(data, loja.datas)
    if (erro) {
      setErroData(erro)
      focar.current = '[aria-invalid="true"]'
      return
    }
    setEnviando(true)
    try {
      const pedido = await criarPedido({
        chave: chaveDoEnvio(data, modalidade),
        itens: vivos.map(({ item: { produtoId, quantidade } }) => ({ produtoId, quantidade })),
        dataDesejada: data,
        modalidade,
        totalVistoCentavos: totalCentavos,
      })
      const texto = montarMensagem(loja.nome, pedido, cartao)
      concluirPedido(texto)
      // Troca /lista por /pronto antes de sair: é a tela que aparece ao voltar do WhatsApp.
      navegar('/pronto', { replace: true })
      irPara(linkDoWhatsapp(loja.whatsapp, texto))
    } catch (falha) {
      setEnviando(false)
      if (falha instanceof ErroApi && falha.dados) await mostrarConflito(falha.dados)
      else {
        setErroEnvio(textoDoErro(falha))
        // Loja pausada no meio do caminho: a nova busca troca a tela inteira.
        if (falha instanceof ErroApi && falha.codigo === 'LOJA_INDISPONIVEL') {
          void consultas.invalidateQueries({ queryKey: chaves.loja })
        }
      }
    }
  }

  async function mostrarConflito(conflito: PedidoConflito) {
    descartarChave()
    const principal = avisoPrincipal(conflito, loja, data)
    setTotalMudou(principal === 'total')
    focar.current = `[data-aviso="${principal}"]`
    // Uma busca antiga ainda a caminho traria de volta os valores velhos.
    await consultas.cancelQueries({ queryKey: chaves.loja })
    consultas.setQueryData<LojaPublica>(chaves.loja, (atual) =>
      aplicarConflito(atual ?? loja, conflito),
    )
  }

  const avisosNoAlto = avisosDeSaida.length > 0 && (
    <div className="mt-4 grid gap-2">
      {avisosDeSaida.map(({ produtoId, nome, motivo }) => (
        <Aviso key={produtoId} tom="atencao" data-aviso="saiu" tabIndex={-1}>
          {motivo === 'EM_FALTA'
            ? `${nome} está em falta e saiu da sua lista.`
            : `${nome} não está mais no catálogo e saiu da sua lista.`}
        </Aviso>
      ))}
    </div>
  )

  if (!vivos.length) {
    return (
      <section ref={tela} className="px-margem pt-7 pb-[110px]">
        {avisosNoAlto}
        {/* O pedido acabou de sair: a tela "Pedido pronto" já está abrindo. */}
        {!enviando && (
          <Vazio
            principal
            titulo="Sua lista está vazia"
            texto="Escolha uma flor e ela aparece aqui."
          >
            <VerAsFlores />
          </Vazio>
        )}
      </section>
    )
  }

  return (
    <section ref={tela} className="px-margem pt-7 pb-[110px]">
      <Voltar para="/">Continuar vendo</Voltar>
      <h1 tabIndex={-1}>Minha lista</h1>
      {avisosNoAlto}
      <div className={duas}>
        {/* Com o aviso de preço a linha cresce: a foto fica no alto, ao lado do nome. */}
        <ul className="[&>li:has([role=status])>:first-child]:self-start">
          {vivos.map(({ item, produto }) => (
            <LinhaDeItem
              key={produto.id}
              fotoId={produto.fotoId}
              nome={produto.nome}
              titulo={
                <Link
                  to={`/p/${produto.id}`}
                  className="inline-flex min-h-11 min-w-11 items-center"
                >
                  {produto.nome}
                </Link>
              }
              valor={
                <b className="text-preco">
                  {formatarPreco(produto.precoCentavos * item.quantidade)}
                </b>
              }
            >
              <Quantidade
                produto={produto.nome}
                valor={item.quantidade}
                aoMudar={(quantidade) => {
                  if (!enviando) trocarItens(mudarQuantidade(itensAgora(), produto.id, quantidade))
                }}
                aoTirar={() => tirar(produto.id)}
              />
              <Botao
                variante="texto"
                aria-label={`Tirar ${produto.nome}`}
                onClick={() => tirar(produto.id)}
              >
                Tirar
              </Botao>
              {item.precoVistoCentavos !== produto.precoCentavos && (
                <Aviso tom="atencao">
                  {`O preço mudou de ${formatarPreco(item.precoVistoCentavos)} para ${formatarPreco(produto.precoCentavos)}.`}
                </Aviso>
              )}
            </LinhaDeItem>
          ))}
        </ul>

        <form noValidate onSubmit={(evento) => void enviar(evento)} className={caixa}>
          <div className="grid gap-3">
            <Opcoes
              titulo="Para quando?"
              valor={outraData ? OUTRA : data || null}
              erro={outraData ? null : erroData}
              opcoes={[
                ...primeiras.map((dia) => ({
                  valor: dia,
                  nome: dataComSemana(dia),
                  rotulo: (
                    <span>
                      {semanaCurta(dia)}
                      <br />
                      {diaEMes(dia)}
                    </span>
                  ),
                })),
                { valor: OUTRA, rotulo: 'Outra data' },
              ]}
              aoMudar={(valor) =>
                mudarData(
                  valor === OUTRA
                    ? { data: '', outraData: true }
                    : { data: valor, outraData: false },
                )
              }
            />
            {outraData && (
              <Campo
                rotulo="Escolha a data"
                type="date"
                min={primeira}
                max={ultima}
                value={data}
                erro={erroData}
                onChange={(evento) => mudarData({ data: evento.target.value, outraData: true })}
              />
            )}
            {dataPerdida && (
              <Aviso tom="atencao" data-aviso="data" tabIndex={-1}>
                {`A data ${diaEMes(dataPerdida)} não está mais disponível. Escolha outra.`}
              </Aviso>
            )}
          </div>

          <div className="grid gap-3">
            <Opcoes
              titulo="Como prefere?"
              valor={modalidade}
              opcoes={modalidadesDaLoja(loja)}
              aoMudar={(valor) => mudar({ modalidade: valor, modalidadeMudou: false })}
            />
            {modalidadeMudou && (
              <Aviso tom="atencao" data-aviso="modalidade" tabIndex={-1}>
                A loja mudou as opções de entrega. Confira a sua escolha.
              </Aviso>
            )}
          </div>

          <Area
            rotulo="Mensagem do cartão (opcional)"
            rows={2}
            maxLength={LIMITE_DO_CARTAO}
            placeholder="Feliz aniversário, com carinho"
            value={cartao}
            apoio={cartao.length >= 160 ? `${cartao.length} de ${LIMITE_DO_CARTAO}` : undefined}
            onChange={(evento) => mudar({ cartao: evento.target.value })}
          />
          <Soma centavos={totalCentavos} />
          {totalMudou && (
            <Aviso tom="atencao" data-aviso="total" tabIndex={-1}>
              {`O total agora é ${formatarPreco(totalCentavos)}. Confira e toque de novo em Pedir pelo WhatsApp.`}
            </Aviso>
          )}
          {erroEnvio && <Aviso tom="erro">{erroEnvio}</Aviso>}
          <Botao type="submit" icone={MessageCircle} ocupado={enviando} textoOcupado="Enviando">
            Pedir pelo WhatsApp
          </Botao>
          <p className="text-apoio text-suave">
            O pagamento e a taxa de entrega são combinados com a loja.
          </p>
        </form>
      </div>
    </section>
  )
}
