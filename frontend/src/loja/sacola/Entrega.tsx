import { type ComponentProps, type ReactNode, useEffect, useId, useRef } from 'react'
import type { LojaPublica } from '../../api/tipos'
import { formatarPreco } from '../../util/preco'
import { diaEMes } from '../../util/datas'
import { mascaraDoTelefone } from '../../util/telefone'
import { BotaoDaLoja } from '../comum/Botao'
import { modalidadesDaLoja } from '../pedido'
import {
  type DadosDaCompra,
  mudarDados,
  useAvisosDaSacola,
  useDadosDaCompra,
  useSacola,
} from './estado'
import { type CampoDaCompra, type ErrosDaCompra, LIMITES, ORDEM_DOS_CAMPOS } from './validacao'

type CampoDeTexto = Exclude<keyof DadosDaCompra, 'outraPessoa'>

function Moldura({
  nome,
  rotulo,
  erro,
  apoio,
  children,
}: {
  nome: CampoDaCompra
  rotulo: string
  erro: string | undefined
  apoio?: ReactNode
  children(ligacao: {
    id: string
    'aria-invalid': true | undefined
    'aria-describedby': string | undefined
  }): ReactNode
}) {
  const id = useId()
  const descricao = [erro && `${id}-erro`, apoio && `${id}-apoio`].filter(Boolean).join(' ')
  return (
    <div className="campo" data-campo={nome}>
      <label htmlFor={id}>{rotulo}</label>
      {children({
        id,
        'aria-invalid': erro ? true : undefined,
        'aria-describedby': descricao || undefined,
      })}
      {erro && (
        <p id={`${id}-erro`} className="erro-do-campo">
          {erro}
        </p>
      )}
      {apoio && (
        <p id={`${id}-apoio`} className="nota">
          {apoio}
        </p>
      )}
    </div>
  )
}

function Escolha<T extends string>({
  nome,
  titulo,
  opcoes,
  valor,
  erro,
  aoMudar,
}: {
  nome: CampoDaCompra
  titulo: string
  opcoes: readonly { valor: T; rotulo: string }[]
  valor: T | ''
  erro?: string
  aoMudar(valor: T): void
}) {
  const id = useId()
  return (
    <fieldset className="escolha" data-campo={nome} data-erro={erro && ''} aria-describedby={erro && `${id}-erro`}>
      <legend className="so-leitor">{titulo}</legend>
      <div className="duas-colunas">
        {opcoes.map((opcao) => (
          <label key={opcao.valor}>
            <input
              type="radio"
              name={id}
              checked={opcao.valor === valor}
              onChange={() => aoMudar(opcao.valor)}
            />
            {opcao.rotulo}
          </label>
        ))}
      </div>
      {erro && (
        <p id={`${id}-erro`} className="erro-do-campo">
          {erro}
        </p>
      )}
    </fieldset>
  )
}

const PARA_QUEM = [
  { valor: 'EU', rotulo: 'Eu mesmo' },
  { valor: 'OUTRA', rotulo: 'Outra pessoa' },
] as const
const PERIODOS = [
  { valor: 'MANHA', rotulo: 'Manhã' },
  { valor: 'TARDE', rotulo: 'Tarde' },
] as const

export function Entrega({
  loja,
  erros,
  tentativa,
  aoMexer,
  aoConferir,
  aoVoltar,
}: {
  loja: LojaPublica
  erros: ErrosDaCompra
  /** Muda a cada "Conferir pedido" recusado: leva o foco ao primeiro campo com erro. */
  tentativa: number
  /** O erro do campo some assim que ele muda. */
  aoMexer(campo: CampoDaCompra): void
  aoConferir(): void
  aoVoltar(): void
}) {
  const { envio, clube, totalCentavos, mudarEnvio } = useSacola()
  const dados = useDadosDaCompra()
  const { dataPerdida, modalidadeMudou } = useAvisosDaSacola()
  const formulario = useRef<HTMLFormElement>(null)
  const modalidades = modalidadesDaLoja(loja)
  const entrega = envio.modalidade === 'ENTREGA'

  const errosAgora = useRef(erros)
  useEffect(() => {
    errosAgora.current = erros
  })
  useEffect(() => {
    if (!tentativa) return
    const primeiro = ORDEM_DOS_CAMPOS.find((campo) => errosAgora.current[campo])
    formulario.current
      ?.querySelector<HTMLElement>(`[data-campo="${primeiro}"] :is(input, textarea)`)
      ?.focus()
  }, [tentativa])

  function texto(
    nome: CampoDeTexto,
    rotulo: string,
    { apoio, ...resto }: ComponentProps<'input'> & { apoio?: ReactNode } = {},
  ) {
    return (
      <Moldura nome={nome} rotulo={rotulo} erro={erros[nome]} apoio={apoio}>
        {(ligacao) => (
          <input
            {...ligacao}
            maxLength={LIMITES[nome]}
            value={dados[nome]}
            onChange={(evento) => {
              aoMexer(nome)
              mudarDados({ [nome]: evento.target.value })
            }}
            {...resto}
          />
        )}
      </Moldura>
    )
  }

  function telefone(nome: 'telefone' | 'telefoneRecebe', rotulo: string, autoComplete: string) {
    return texto(nome, rotulo, {
      type: 'tel',
      inputMode: 'tel',
      autoComplete,
      placeholder: '(11) 90000-0000',
      onChange: ({ target }) => {
        aoMexer(nome)
        // Quem corrige no meio do número não perde o lugar do cursor.
        const noFim = target.selectionStart === target.value.length
        const apagando = target.value.length < dados[nome].length
        mudarDados({
          [nome]: noFim && !apagando ? mascaraDoTelefone(target.value) : target.value,
        })
      },
    })
  }

  const perdida =
    dataPerdida && `O dia ${diaEMes(dataPerdida)} não está mais disponível. Escolha outro.`
  return (
    <form
      ref={formulario}
      noValidate
      className="passo"
      onSubmit={(evento) => {
        evento.preventDefault()
        aoConferir()
      }}
    >
      <section className="grupo">
        <h3>Quem está comprando</h3>
        {texto('nome', 'Seu nome', { autoComplete: 'name' })}
        {telefone('telefone', 'Seu WhatsApp', 'tel-national')}
      </section>

      <section className="grupo">
        <h3>Quem vai receber</h3>
        <Escolha
          nome="outraPessoa"
          titulo="Quem vai receber"
          opcoes={PARA_QUEM}
          valor={dados.outraPessoa ? 'OUTRA' : 'EU'}
          aoMudar={(valor) => mudarDados({ outraPessoa: valor === 'OUTRA' })}
        />
        {dados.outraPessoa && (
          <div className="duas-colunas largas">
            {texto('nomeRecebe', 'Nome de quem recebe', { autoComplete: 'off' })}
            {telefone('telefoneRecebe', 'Telefone de quem recebe', 'off')}
          </div>
        )}
      </section>

      <section className="grupo">
        <h3>{modalidades.length === 1 && !entrega ? 'Retirada na loja' : 'Entrega'}</h3>
        {modalidadeMudou && (
          <p className="atencao" role="status">
            A loja mudou as opções de entrega. Confira a sua escolha.
          </p>
        )}
        {modalidades.length > 1 && (
          <Escolha
            nome="modalidade"
            titulo="Entrega ou retirada"
            opcoes={modalidades}
            valor={envio.modalidade}
            erro={erros.modalidade}
            aoMudar={(modalidade) => {
              aoMexer('modalidade')
              mudarEnvio({ modalidade })
            }}
          />
        )}
        {entrega && (
          <>
            {texto('rua', 'Rua', { autoComplete: 'address-line1' })}
            <div className="duas-colunas largas">
              {texto('numero', 'Número', { autoComplete: 'off' })}
              {texto('complemento', 'Complemento (opcional)', { autoComplete: 'address-line2' })}
              {texto('bairro', 'Bairro', { autoComplete: 'address-level3' })}
              {texto('cidade', 'Cidade', { autoComplete: 'address-level2' })}
            </div>
            {texto('referencia', 'Ponto de referência (opcional)', { autoComplete: 'off' })}
          </>
        )}
        <Moldura
          nome="data"
          rotulo="Dia"
          erro={erros.data && perdida ? perdida : (erros.data ?? (perdida || undefined))}
          apoio={clube ? 'É o dia da primeira entrega.' : undefined}
        >
          {(ligacao) => (
            <input
              {...ligacao}
              type="date"
              min={loja.datas.primeira}
              max={loja.datas.ultima}
              value={envio.data}
              onChange={(evento) => {
                aoMexer('data')
                mudarEnvio({ data: evento.target.value })
              }}
            />
          )}
        </Moldura>
        <p className="rotulo" aria-hidden="true">
          Período
        </p>
        <Escolha
          nome="periodo"
          titulo="Período"
          opcoes={PERIODOS}
          valor={envio.periodo}
          erro={erros.periodo}
          aoMudar={(periodo) => {
            aoMexer('periodo')
            mudarEnvio({ periodo })
          }}
        />
      </section>

      <section className="grupo">
        <h3>Cartão</h3>
        <Moldura
          nome="cartao"
          rotulo="Mensagem (opcional)"
          erro={erros.cartao}
          apoio={dados.cartao.length >= 130 ? `${dados.cartao.length} de ${LIMITES.cartao}` : undefined}
        >
          {(ligacao) => (
            <textarea
              {...ligacao}
              rows={3}
              maxLength={LIMITES.cartao}
              value={dados.cartao}
              onChange={(evento) => mudarDados({ cartao: evento.target.value })}
            />
          )}
        </Moldura>
      </section>

      <p className="soma">
        Total <b>{formatarPreco(totalCentavos)}</b>
      </p>
      <BotaoDaLoja type="submit">Conferir pedido</BotaoDaLoja>
      <BotaoDaLoja variante="contorno" onClick={aoVoltar}>
        Voltar à sacola
      </BotaoDaLoja>
    </form>
  )
}
