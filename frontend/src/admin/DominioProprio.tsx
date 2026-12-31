import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Copy } from 'lucide-react'
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { definirDominio, removerDominio, verificarDominio } from '../api/admin'
import { chaves } from '../api/chaves'
import { ErroApi } from '../api/cliente'
import { mensagemDoErro } from '../api/erros'
import type { Dominio, DominioResposta, HortoDetalhe } from '../api/tipos'
import { avisar, avisarCopia } from '../componentes/avisar'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { Campo } from '../componentes/Campo'
import { Confirmacao } from '../componentes/Confirmacao'
import { caixa, classes } from '../componentes/estilos'
import { Icone } from '../componentes/Icone'
import { Selo } from '../componentes/Selo'
import { z } from '../config/zod'
import { copiar } from '../util/copiar'
import { formatarInstante } from '../util/datas'
import { juntar, semHttps } from '../util/texto'
import { mudarHorto } from './consultas'
import { FalhaAoSalvar } from '../gestao/FalhaAoSalvar'
import { useFormulario } from '../gestao/useFormulario'

// O resto da conferência é do servidor, que aceita o endereço colado com https:// e caminho.
const esquema = z.object({
  dominio: z.string().trim().min(1, 'Escreva como hortodoexemplo.com.br.'),
})

function SemDominio({
  horto,
  aoReceber,
}: {
  horto: HortoDetalhe
  aoReceber: (resposta: DominioResposta) => void
}) {
  const { ref, campo, falha, ocupado, aoEnviar } = useFormulario({
    esquema,
    valores: { dominio: '' },
    campos: { dominio: 'dominio' },
    enviar: async ({ dominio }) => aoReceber(await definirDominio(horto.id, dominio)),
  })
  return (
    <form ref={ref} noValidate className="grid gap-[18px]" onSubmit={(evento) => void aoEnviar(evento)}>
      <Campo
        rotulo="Domínio"
        placeholder="hortodoexemplo.com.br"
        inputMode="url"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        apoio={`Sem domínio próprio, o horto usa ${semHttps(horto.enderecoIncluso)}.`}
        {...campo('dominio')}
      />
      <FalhaAoSalvar falha={falha} mudou={false} />
      <Botao
        type="submit"
        variante="contorno"
        ocupado={ocupado}
        textoOcupado="Salvando"
        className="justify-self-start"
      >
        Salvar domínio
      </Botao>
    </form>
  )
}

function Copiavel({ valor }: { valor: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className="wrap-anywhere">{valor}</span>
      <button
        type="button"
        aria-label={`Copiar ${valor}`}
        className="grid size-11 flex-none place-items-center rounded-loja text-preco"
        onClick={() => void copiar(valor).then((certo) => avisarCopia(certo, 'Valor copiado'))}
      >
        <Icone de={Copy} tamanho={18} />
      </button>
    </span>
  )
}

const COLUNAS = 'lg:grid lg:grid-cols-[72px_1fr_1fr] lg:gap-x-3'

/** Tabela em telas largas; nas outras, cada registro vira um bloco de rótulo e valor. */
function Registros({ registros }: { registros: Dominio['registros'] }) {
  return (
    <div>
      <p aria-hidden="true" className={classes('hidden max-w-none text-apoio text-suave', COLUNAS)}>
        <span>Tipo</span>
        <span>Nome</span>
        <span>Valor</span>
      </p>
      <ul className="grid gap-3 lg:gap-0">
        {registros.map(({ tipo, nome, valor }) => (
          <li
            key={tipo}
            className="max-lg:rounded-loja max-lg:border max-lg:border-linha max-lg:px-4 max-lg:py-3 lg:border-t lg:border-linha lg:py-1"
          >
            <dl className={classes('items-center', COLUNAS)}>
              {[
                { rotulo: 'Tipo', conteudo: <b className="font-semibold">{tipo}</b> },
                { rotulo: 'Nome', conteudo: <Copiavel valor={nome} /> },
                { rotulo: 'Valor', conteudo: <Copiavel valor={valor} /> },
              ].map(({ rotulo, conteudo }) => (
                <div
                  key={rotulo}
                  className="max-lg:grid max-lg:grid-cols-[52px_1fr] max-lg:items-center max-lg:gap-x-3"
                >
                  <dt className="text-apoio text-suave lg:sr-only">{rotulo}</dt>
                  <dd>{conteudo}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ResultadoDaConsulta({
  verificacao: { situacao, encontrados },
  ip,
}: {
  verificacao: NonNullable<DominioResposta['verificacao']>
  ip: string
}) {
  if (situacao === 'ATIVO') return null
  if (situacao === 'SEM_RESPOSTA') {
    return (
      <Aviso tom="erro">A consulta demorou demais. Tente de novo em alguns minutos.</Aviso>
    )
  }
  if (situacao === 'SEM_REGISTRO') {
    return (
      <Aviso tom="atencao">
        Ainda não encontramos o registro A. Confira se ele aponta para {ip}.
      </Aviso>
    )
  }
  const outros = encontrados.filter((endereco) => endereco !== ip)
  return (
    <Aviso tom="atencao">
      {outros.length < encontrados.length
        ? `O domínio também aponta para ${juntar(outros)}. Deixe só o registro A para ${ip}.`
        : `O domínio aponta para ${juntar(outros)}. Falta trocar o registro A para ${ip}.`}
    </Aviso>
  )
}

function ComDominio({
  horto,
  dominio,
  aoReceber,
}: {
  horto: HortoDetalhe
  dominio: Dominio
  aoReceber: (resposta: DominioResposta) => void
}) {
  const cliente = useQueryClient()
  const [removendo, setRemovendo] = useState(false)
  // Removido ou trocado em outra janela: busca como ficou.
  const aoFalhar = (erro: Error) => {
    if (erro instanceof ErroApi && (erro.status === 404 || erro.status === 409)) {
      void cliente.invalidateQueries({ queryKey: chaves.horto(horto.id) })
    }
  }
  const consulta = useMutation({
    mutationFn: () => verificarDominio(horto.id),
    onSuccess: (resposta) => {
      aoReceber(resposta)
      if (resposta.verificacao?.situacao === 'ATIVO') avisar('Domínio ativo')
    },
    onError: aoFalhar,
  })
  const remocao = useMutation({
    mutationFn: () => removerDominio(horto.id),
    onSuccess: (resposta) => {
      setRemovendo(false)
      aoReceber(resposta)
      avisar('Domínio removido')
    },
    onError: aoFalhar,
  })
  const ativo = dominio.status === 'ATIVO'
  const ip = dominio.registros.find(({ tipo }) => tipo === 'A')?.valor ?? ''
  const verificacao = consulta.data?.verificacao

  let situacao: ReactNode
  if (ativo) {
    situacao = (
      <div>
        <p>Este é o endereço oficial da loja. O endereço incluso leva para ele.</p>
        {dominio.verificadoEm && (
          <p className="text-apoio text-suave">
            Verificado em {formatarInstante(dominio.verificadoEm)}.
          </p>
        )}
      </div>
    )
  } else {
    situacao = (
      <>
        <p>
          Peça ao dono do domínio para criar estes dois registros, no site onde ele foi comprado:
        </p>
        <Registros registros={dominio.registros} />
        <p className="text-apoio text-suave">
          A mudança pode levar algumas horas para valer. Até lá, a loja continua no endereço
          incluso.
        </p>
        {verificacao && !consulta.isPending && (
          <ResultadoDaConsulta verificacao={verificacao} ip={ip} />
        )}
        {consulta.error && (
          <Aviso tom="erro">
            {mensagemDoErro(
              consulta.error,
              'Não deu para verificar. Tente de novo.',
              'Sem internet. Confira a conexão.',
            )}
          </Aviso>
        )}
      </>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-semibold wrap-anywhere">{dominio.dominio}</p>
        <Selo tom={ativo ? 'normal' : 'enviado'}>{ativo ? 'Ativo' : 'Pendente'}</Selo>
      </div>
      {situacao}
      <div className="flex flex-wrap items-center gap-3">
        {!ativo && (
          <Botao
            variante="contorno"
            ocupado={consulta.isPending}
            textoOcupado="Verificando"
            onClick={() => consulta.mutate()}
          >
            Verificar agora
          </Botao>
        )}
        <Botao variante="texto" onClick={() => setRemovendo(true)}>
          Remover domínio
        </Botao>
      </div>
      <Confirmacao
        aberta={removendo}
        titulo={`Remover ${dominio.dominio}?`}
        texto={`A loja volta a usar ${semHttps(horto.enderecoIncluso)}. Links com o domínio antigo param de abrir.`}
        acao="Remover"
        perigo
        ocupado={remocao.isPending}
        textoOcupado="Removendo"
        erro={
          remocao.error &&
          mensagemDoErro(
            remocao.error,
            'Não deu para remover. Tente de novo.',
            'Sem internet. Confira a conexão.',
          )
        }
        aoConfirmar={() => remocao.mutate()}
        aoVoltar={() => {
          setRemovendo(false)
          remocao.reset()
        }}
      />
    </>
  )
}

/** Quando a caixa muda de estado, o botão tocado some: o foco vai para o título dela. */
function useFocoAoMudar(estado: string): RefObject<HTMLHeadingElement | null> {
  const titulo = useRef<HTMLHeadingElement>(null)
  const anterior = useRef(estado)
  useEffect(() => {
    if (anterior.current === estado) return
    anterior.current = estado
    titulo.current?.focus({ preventScroll: true })
  }, [estado])
  return titulo
}

/** Salva sozinho, sem mexer no rascunho do visual. */
export function DominioProprio({ horto }: { horto: HortoDetalhe }) {
  const cliente = useQueryClient()
  const { dominio } = horto
  const titulo = useFocoAoMudar(dominio ? `${dominio.dominio} ${dominio.status}` : '')
  const aoReceber = ({ dominio: novo, endereco }: DominioResposta) =>
    mudarHorto(cliente, horto.id, { dominio: novo, endereco })
  return (
    <section className={caixa} aria-labelledby="dominio-proprio">
      <h2 id="dominio-proprio" ref={titulo} tabIndex={-1} className="text-h3 outline-none">
        Domínio próprio (opcional)
      </h2>
      {dominio ? (
        <ComDominio
          key={dominio.dominio}
          horto={horto}
          dominio={dominio}
          aoReceber={aoReceber}
        />
      ) : (
        <SemDominio horto={horto} aoReceber={aoReceber} />
      )}
    </section>
  )
}
