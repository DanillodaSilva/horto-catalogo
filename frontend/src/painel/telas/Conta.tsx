import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId } from 'react'
import { useWatch } from 'react-hook-form'
import { chaves } from '../../api/chaves'
import { salvarAtendimento } from '../../api/painel'
import type { Atendimento } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { Esqueleto } from '../../componentes/Carregando'
import { Chave } from '../../componentes/Chave'
import { caixa } from '../../componentes/estilos'
import { OpcoesDeMarcar } from '../../componentes/Opcoes'
import { SairSemSalvar } from '../../componentes/SairSemSalvar'
import { dataComSemana, DIAS } from '../../util/datas'
import { esquemaDoAtendimento, valoresDoAtendimento } from '../atendimento'
import { consultaDoAtendimento } from '../consultas'
import { BotaoSair } from '../../gestao/BotaoSair'
import { Dados } from '../../gestao/Dados'
import { FalhaAoSalvar } from '../../gestao/FalhaAoSalvar'
import { FormularioDeSenha } from '../FormularioDeSenha'
import { useEu } from '../../gestao/sessao'
import { useFormulario } from '../../gestao/useFormulario'
import { useTituloDoPainel } from '../useTituloDoPainel'

const OPCOES_DE_DIA = DIAS.map(({ id, curto, nome }) => ({
  valor: id,
  rotulo: curto.charAt(0).toUpperCase() + curto.slice(1),
  nome,
}))

const FORMAS = [
  { nome: 'retirada', rotulo: 'Retirar na loja' },
  { nome: 'entrega', rotulo: 'Receber em casa' },
] as const

function FormularioDeAtendimento({ atendimento }: { atendimento: Atendimento }) {
  const cliente = useQueryClient()
  const id = useId()
  const formulario = useFormulario({
    esquema: esquemaDoAtendimento,
    valores: valoresDoAtendimento(atendimento),
    versao: atendimento.versao,
    campos: {
      diasSemana: 'diasSemana',
      antecedenciaDias: 'antecedenciaDias',
      horaLimite: 'horaLimite',
      fazRetirada: 'recebe',
      fazEntrega: 'recebe',
    },
    enviar: async ({ diasSemana, antecedenciaDias, horaLimite, recebe }, versao) => {
      const salvo = await salvarAtendimento({
        diasSemana,
        antecedenciaDias,
        horaLimite,
        fazRetirada: recebe.retirada,
        fazEntrega: recebe.entrega,
        versao: versao ?? atendimento.versao,
      })
      recomecar(valoresDoAtendimento(salvo), salvo.versao)
      cliente.setQueryData(chaves.atendimento, salvo)
      avisar('Atendimento salvo')
    },
  })
  const { ref, campo, erroDe, falha, mudou, ocupado, aoEnviar, recomecar } = formulario
  const { control, setValue, clearErrors } = formulario
  const [dias, recebe] = useWatch({ control, name: ['diasSemana', 'recebe'] })
  const erroDeRecebe = erroDe('recebe')

  async function atualizar() {
    const novo = await cliente.fetchQuery({ ...consultaDoAtendimento, staleTime: 0 })
    recomecar(valoresDoAtendimento(novo), novo.versao)
  }

  return (
    <form ref={ref} noValidate className="grid gap-[18px]" onSubmit={(evento) => void aoEnviar(evento)}>
      <OpcoesDeMarcar
        titulo="Dias de trabalho"
        opcoes={OPCOES_DE_DIA}
        valores={dias}
        erro={erroDe('diasSemana')}
        aoMudar={(novos) => {
          setValue('diasSemana', novos, { shouldDirty: true })
          clearErrors('diasSemana')
        }}
      />
      <Campo
        rotulo="Antecedência do pedido, em dias"
        inputMode="numeric"
        maxLength={2}
        autoComplete="off"
        apoio="Use 0 para aceitar pedido para o mesmo dia."
        {...campo('antecedenciaDias')}
      />
      <Campo
        rotulo="Hora limite"
        type="time"
        apoio="A partir dessa hora, o pedido conta como feito no dia seguinte."
        {...campo('horaLimite')}
      />
      <fieldset aria-describedby={erroDeRecebe ? `${id}-erro` : undefined}>
        <legend className="mb-[7px] font-bold">Como o cliente recebe</legend>
        {FORMAS.map(({ nome, rotulo }) => (
          <div key={nome} className="flex min-h-12 items-center justify-between gap-3">
            <label htmlFor={`${id}-${nome}`} className="flex-1 py-2">
              {rotulo}
            </label>
            <Chave
              id={`${id}-${nome}`}
              ligada={recebe[nome]}
              aria-invalid={erroDeRecebe ? true : undefined}
              aoMudar={(ligada) => {
                setValue('recebe', { ...recebe, [nome]: ligada }, { shouldDirty: true })
                clearErrors('recebe')
              }}
            />
          </div>
        ))}
        {erroDeRecebe && (
          <p id={`${id}-erro`} className="mt-[7px] text-mini text-erro">
            {erroDeRecebe}
          </p>
        )}
      </fieldset>
      <p role="status" className="rounded-[22px] bg-faixa p-[18px] text-texto-faixa">
        {mudou ? (
          'Salve para ver a primeira data.'
        ) : (
          <>
            Hoje, a primeira data para o cliente é <b>{dataComSemana(atendimento.primeiraData)}</b>.
          </>
        )}
      </p>
      <FalhaAoSalvar falha={falha} mudou={mudou} atualizar={atualizar} />
      <Botao
        type="submit"
        ocupado={ocupado}
        textoOcupado="Salvando"
        className="justify-self-start"
      >
        Salvar atendimento
      </Botao>
      <SairSemSalvar mudou={mudou} />
    </form>
  )
}

export function Conta() {
  useTituloDoPainel('Conta')
  const { data: eu } = useEu()
  const consulta = useQuery(consultaDoAtendimento)
  return (
    <>
      <h1>Conta</h1>
      <div className="mt-6 grid grid-cols-2 items-start gap-6 max-[1001px]:grid-cols-1">
        <section className={caixa} aria-labelledby="atendimento">
          <h2 id="atendimento" className="text-h3">
            Atendimento
          </h2>
          <Dados
            consulta={consulta}
            esqueleto={
              <div className="grid gap-[18px]">
                <Esqueleto className="h-[100px]" />
                <Esqueleto className="h-[50px]" />
                <Esqueleto className="h-[50px]" />
                <Esqueleto className="h-[100px]" />
              </div>
            }
          >
            {(atendimento) => <FormularioDeAtendimento atendimento={atendimento} />}
          </Dados>
        </section>
        <section className={caixa} aria-labelledby="senha">
          <h2 id="senha" className="text-h3">
            Senha
          </h2>
          <FormularioDeSenha email={eu?.email ?? ''} />
        </section>
      </div>
      <p className="mt-6">Quer mudar algo na sua loja? Fale com quem cuida do seu site.</p>
      {/* Em telas largas, está no fim do menu. */}
      <BotaoSair className="mt-6 min-[821px]:hidden" />
    </>
  )
}
