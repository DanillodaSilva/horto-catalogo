import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { mudarStatusDoHorto } from '../../api/admin'
import { chaves } from '../../api/chaves'
import { mensagemDoErro } from '../../api/erros'
import { urlFoto } from '../../api/foto'
import type { HortoResumo, HortosAdmin } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { Busca } from '../../componentes/Campo'
import { Esqueleto } from '../../componentes/Carregando'
import { Confirmacao } from '../../componentes/Confirmacao'
import { estiloDoBotao } from '../../componentes/estilos'
import { Icone } from '../../componentes/Icone'
import { Logo } from '../../componentes/Logo'
import { Numeros } from '../../componentes/Numeros'
import { Selo } from '../../componentes/Selo'
import { Tema } from '../../componentes/Tema'
import { Vazio } from '../../componentes/Vazio'
import { contar, normalizar, semHttps } from '../../util/texto'
import { comHorto, consultaDosHortos } from '../consultas'
import { Dados } from '../../gestao/Dados'
import { useTituloDoAdmin } from '../useTituloDoAdmin'

const GRADE = 'mt-[22px] grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-[18px]'

function Capa({ id }: { id: string | null }) {
  const [quebrada, setQuebrada] = useState<string | null>(null)
  if (!id || id === quebrada) return null
  return (
    <img
      src={urlFoto(id, 'pequena')}
      alt=""
      width={480}
      height={480}
      loading="lazy"
      decoding="async"
      className="absolute inset-0 size-full object-cover"
      onError={() => setQuebrada(id)}
    />
  )
}

/** Com as cores, a letra e os cantos do próprio horto. */
function Cartao({ horto, aoMudarStatus }: { horto: HortoResumo; aoMudarStatus: () => void }) {
  const { id, nome, email, status, endereco, visual, produtos, pedidos } = horto
  const noAr = status === 'ATIVA'
  return (
    <li className="grid">
      <Tema
        visual={visual}
        className="flex flex-col overflow-hidden rounded-caixa border border-linha bg-papel!"
      >
        <div className="relative flex h-[92px] flex-none items-end bg-faixa px-[18px]">
          <Capa id={visual.capaId} />
          <span className="relative translate-y-[22px]">
            <Logo nome={nome} logoId={visual.logoId} tamanho="cartao" />
          </span>
        </div>
        <div className="grid flex-1 content-start gap-2.5 px-[18px] pt-8 pb-[18px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-h3 wrap-anywhere">{nome}</h2>
            <Selo tom={noAr ? 'normal' : 'ruim'}>{noAr ? 'No ar' : 'Pausado'}</Selo>
          </div>
          <p className="font-semibold text-preco wrap-anywhere">{semHttps(endereco)}</p>
          <p className="text-apoio text-suave wrap-anywhere">
            {contar(produtos, 'produto', 'produtos')}, {contar(pedidos, 'pedido', 'pedidos')}
            <br />
            Login: {email}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={`/hortos/${id}/visual`}
              aria-label={`Mudar visual: ${nome}`}
              className={estiloDoBotao()}
            >
              Mudar visual
            </Link>
            <a
              href={endereco}
              target="_blank"
              rel="noreferrer"
              aria-label={`Ver o site: ${nome}`}
              className={estiloDoBotao('contorno')}
            >
              Ver o site
            </a>
            <Link
              to={`/hortos/${id}/dados`}
              aria-label={`Dados e acesso: ${nome}`}
              className={estiloDoBotao('texto')}
            >
              Dados e acesso
            </Link>
            <Botao
              variante="texto"
              aria-label={`${noAr ? 'Pausar' : 'Reativar'}: ${nome}`}
              onClick={aoMudarStatus}
            >
              {noAr ? 'Pausar' : 'Reativar'}
            </Botao>
          </div>
        </div>
      </Tema>
    </li>
  )
}

function MudarStatus({ horto, aoFechar }: { horto: HortoResumo; aoFechar: () => void }) {
  const cliente = useQueryClient()
  const pausar = horto.status === 'ATIVA'
  const mudanca = useMutation({
    mutationFn: () => mudarStatusDoHorto(horto.id, pausar ? 'PAUSADA' : 'ATIVA'),
    onSuccess: async (novo) => {
      // Uma leitura no meio do caminho traria o status antigo de volta.
      await cliente.cancelQueries({ queryKey: chaves.hortos })
      cliente.setQueryData<HortosAdmin>(chaves.hortos, (dados) => comHorto(dados, novo))
      avisar(pausar ? `${horto.nome} foi pausado` : `${horto.nome} voltou ao ar`)
      aoFechar()
    },
  })
  return (
    <Confirmacao
      aberta
      titulo={`${pausar ? 'Pausar' : 'Reativar'} ${horto.nome}?`}
      texto={
        pausar
          ? 'O site mostra um aviso de indisponível e o horto não entra no painel. Nada é apagado.'
          : 'O site volta ao ar e o horto entra no painel de novo.'
      }
      acao={pausar ? 'Pausar' : 'Reativar'}
      perigo={pausar}
      ocupado={mudanca.isPending}
      textoOcupado={pausar ? 'Pausando' : 'Reativando'}
      erro={
        mudanca.error &&
        mensagemDoErro(
          mudanca.error,
          `Não deu para ${pausar ? 'pausar' : 'reativar'}. Tente de novo.`,
          'Sem internet. Confira a conexão.',
        )
      }
      aoConfirmar={() => mudanca.mutate()}
      aoVoltar={aoFechar}
    />
  )
}

function Lista({ dados: { resumo, hortos } }: { dados: HortosAdmin }) {
  const [busca, setBusca] = useState('')
  const [escolhido, setEscolhido] = useState<number | null>(null)
  const temBusca = hortos.length > 6
  const termo = temBusca ? normalizar(busca) : ''
  const encontrados = hortos.filter(({ nome }) => normalizar(nome).includes(termo))
  const horto = hortos.find(({ id }) => id === escolhido)

  if (!hortos.length) {
    return (
      <Vazio
        titulo="Nenhum horto ainda"
        texto="Crie o primeiro para ele cadastrar os produtos."
      />
    )
  }
  return (
    <>
      <Numeros
        itens={[
          { valor: resumo.noAr, rotulo: 'no ar' },
          { valor: resumo.pausados, rotulo: 'pausados' },
          { valor: resumo.pedidosRecebidos, rotulo: 'pedidos recebidos' },
        ]}
      />
      {temBusca && (
        <>
          <Busca rotulo="Buscar horto" valor={busca} aoMudar={setBusca} />
          <p className="sr-only" role="status">
            {contar(encontrados.length, 'horto', 'hortos')}
          </p>
        </>
      )}
      {encontrados.length ? (
        <ul className={GRADE}>
          {encontrados.map((um) => (
            <Cartao key={um.id} horto={um} aoMudarStatus={() => setEscolhido(um.id)} />
          ))}
        </ul>
      ) : (
        <Vazio texto="Nenhum horto com esse nome." />
      )}
      {horto && <MudarStatus horto={horto} aoFechar={() => setEscolhido(null)} />}
    </>
  )
}

export function Hortos() {
  useTituloDoAdmin('Meus hortos')
  const consulta = useQuery(consultaDosHortos)
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Meus hortos</h1>
        <Link to="/hortos/novo" className={estiloDoBotao()}>
          <Icone de={Plus} />
          Novo horto
        </Link>
      </div>
      <Dados
        consulta={consulta}
        esqueleto={
          <>
            <Esqueleto className="my-[18px] h-[100px]" />
            <div className={GRADE}>
              <Esqueleto className="h-[330px]" />
              <Esqueleto className="h-[330px]" />
              <Esqueleto className="h-[330px]" />
            </div>
          </>
        }
      >
        {(dados) => <Lista dados={dados} />}
      </Dados>
    </>
  )
}
