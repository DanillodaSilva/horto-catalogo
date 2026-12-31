import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { mudarStatusDoHorto } from '../../api/admin'
import { chaves } from '../../api/chaves'
import { mensagemDoErro } from '../../api/erros'
import type { HortoResumo, HortosAdmin } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { Busca } from '../../componentes/Campo'
import { Esqueleto } from '../../componentes/Carregando'
import { Confirmacao } from '../../componentes/Confirmacao'
import { classes, estiloDoBotao } from '../../componentes/estilos'
import { Selo } from '../../componentes/Selo'
import { Vazio } from '../../componentes/Vazio'
import { contar, normalizar, semHttps } from '../../util/texto'
import { comHorto, consultaDosHortos } from '../consultas'
import { Dados } from '../../gestao/Dados'
import { useTituloDoAdmin } from '../useTituloDoAdmin'
import { Vitrine } from '../Vitrine'

function Numero({ quantos, um, varios }: { quantos: number; um: string; varios: string }) {
  return (
    <p>
      <b className="font-titulo block text-[30px]/[1.1]">{quantos}</b> {quantos === 1 ? um : varios}
    </p>
  )
}

function Cartao({ horto, aoMudarStatus }: { horto: HortoResumo; aoMudarStatus: () => void }) {
  const { id, nome, status, endereco, visual, pedidosNoMes, vendasNoMes } = horto
  const noAr = status === 'ATIVA'
  return (
    <li className={classes('g-horto', !noAr && 'g-pausada')}>
      <div>
        <Vitrine nome={nome} visual={visual} className="aspect-16/10" />
        <span className="absolute top-4 left-4">
          <Selo tom={noAr ? 'claro' : 'ruim'}>{noAr ? 'No ar' : 'Pausada'}</Selo>
        </span>
      </div>
      <div className="px-6 pt-5 pb-6 max-[600px]:px-[18px]">
        <h2 className="wrap-anywhere">{nome}</h2>
        <p className="text-suave wrap-anywhere">{semHttps(endereco)}</p>
        <div className="mt-4 mb-5 flex flex-wrap gap-x-[30px] gap-y-2" role="group" aria-label="Neste mês">
          <Numero quantos={pedidosNoMes} um="pedido" varios="pedidos" />
          <Numero quantos={vendasNoMes} um="venda" varios="vendas" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/hortos/${id}/visual`}
            aria-label={`Mudar visual: ${nome}`}
            className={estiloDoBotao()}
          >
            Mudar visual
          </Link>
          <Botao
            variante="contorno"
            aria-label={`${noAr ? 'Pausar' : 'Reativar'}: ${nome}`}
            onClick={aoMudarStatus}
          >
            {noAr ? 'Pausar' : 'Reativar'}
          </Botao>
          <span className="flex flex-wrap gap-x-4">
            <a
              href={endereco}
              target="_blank"
              rel="noreferrer"
              aria-label={`Ver o site: ${nome}`}
              className={estiloDoBotao('texto')}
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
          </span>
        </div>
      </div>
    </li>
  )
}

function Soma({ resumo }: Pick<HortosAdmin, 'resumo'>) {
  const itens = [
    { valor: resumo.noAr, rotulo: resumo.noAr === 1 ? 'loja no ar' : 'lojas no ar' },
    { valor: resumo.pedidosNoMes, rotulo: resumo.pedidosNoMes === 1 ? 'pedido no mês' : 'pedidos no mês' },
    { valor: resumo.vendasNoMes, rotulo: resumo.vendasNoMes === 1 ? 'venda confirmada' : 'vendas confirmadas' },
  ]
  return (
    <dl className="g-soma">
      {itens.map(({ valor, rotulo }) => (
        <div key={rotulo}>
          <dt>{rotulo}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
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
      avisar(pausar ? `${horto.nome} está pausada` : `${horto.nome} voltou ao ar`)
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
      <Soma resumo={resumo} />
      {temBusca && (
        <div className="mb-6">
          <Busca rotulo="Buscar horto" valor={busca} aoMudar={setBusca} />
          <p className="sr-only" role="status">
            {contar(encontrados.length, 'horto', 'hortos')}
          </p>
        </div>
      )}
      {encontrados.length ? (
        <ul className="g-hortos">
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
  useTituloDoAdmin('Hortos')
  const consulta = useQuery(consultaDosHortos)
  return (
    <>
      <div className="g-cabeca">
        <h1>Cada horto, uma cara</h1>
        <Link to="/hortos/novo" className={estiloDoBotao()}>
          Criar horto
        </Link>
      </div>
      <Dados
        consulta={consulta}
        esqueleto={
          <>
            <Esqueleto className="mb-7 h-[130px] rounded-[28px]" />
            <div className="g-hortos">
              <Esqueleto className="h-[460px] rounded-[28px]" />
              <Esqueleto className="h-[460px] rounded-[28px]" />
            </div>
          </>
        }
      >
        {(dados) => <Lista dados={dados} />}
      </Dados>
    </>
  )
}
