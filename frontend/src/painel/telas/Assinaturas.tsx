import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId } from 'react'
import { useWatch } from 'react-hook-form'
import { chaves } from '../../api/chaves'
import { ErroApi } from '../../api/cliente'
import { salvarClube } from '../../api/painel'
import type { ClubePainel, TamanhoDoClube } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { Esqueleto } from '../../componentes/Carregando'
import { Chave } from '../../componentes/Chave'
import { caixa } from '../../componentes/estilos'
import { SairSemSalvar } from '../../componentes/SairSemSalvar'
import { Dados } from '../../gestao/Dados'
import { FalhaAoSalvar } from '../../gestao/FalhaAoSalvar'
import { useFormulario } from '../../gestao/useFormulario'
import { RITMOS, valorDoClube } from '../../util/clube'
import { formatarPreco } from '../../util/preco'
import {
  camposDaRecusa,
  type ClubeNoFormulario,
  esquemaDoClube,
  ofertaEscrita,
  TAMANHOS,
  valoresDoClube,
} from '../clube'
import { consultaDoClube } from '../consultas'
import { PedidosEmPaginas } from '../PedidosEmPaginas'
import { useTituloDoPainel } from '../useTituloDoPainel'

const CAMPOS = {
  ativo: 'ativo',
  tamanhos: 'ativo',
  descontoSemanal: 'descontoSemanal',
  descontoQuinzenal: 'descontoQuinzenal',
  'P.nome': 'P.nome',
  'P.apoio': 'P.apoio',
  'P.precoCentavos': 'P.preco',
  'M.nome': 'M.nome',
  'M.apoio': 'M.apoio',
  'M.precoCentavos': 'M.preco',
  'G.nome': 'G.nome',
  'G.apoio': 'G.apoio',
  'G.precoCentavos': 'G.preco',
} as const

function Previa({ valores }: { valores: ClubeNoFormulario }) {
  const oferta = ofertaEscrita(valores)
  return (
    <div aria-live="polite" className="grid gap-3 rounded-[22px] bg-faixa p-[18px] text-texto-faixa">
      <h3>Quanto o cliente paga</h3>
      {oferta.tamanhos.length === 0 && (
        <p>Ofereça um tamanho e escreva o preço para ver o valor por mês.</p>
      )}
      {oferta.tamanhos.map(({ tamanho, nome }) => (
        <div key={tamanho} className="wrap-anywhere">
          <p className="font-bold">{nome}</p>
          <ul>
            {RITMOS.map(({ valor, rotulo }) => {
              const conta = valorDoClube(oferta, tamanho, valor)
              return (
                conta && (
                  <li key={valor}>
                    {rotulo}: {formatarPreco(conta.entregaCentavos)} cada,{' '}
                    {formatarPreco(conta.mensalCentavos)} por mês
                  </li>
                )
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

function Formulario({ clube }: { clube: ClubePainel }) {
  const cliente = useQueryClient()
  const id = useId()
  const formulario = useFormulario({
    esquema: esquemaDoClube,
    valores: valoresDoClube(clube),
    versao: clube.versao,
    campos: CAMPOS,
    enviar: async ({ ativo, descontoSemanal, descontoQuinzenal, tamanhos }, versao) => {
      const salvo = await salvarClube({
        ativo,
        descontoSemanal,
        descontoQuinzenal,
        tamanhos,
        versao: versao ?? clube.versao,
      }).catch((erro: unknown) => {
        if (erro instanceof ErroApi) {
          const campos = camposDaRecusa(erro.campos, tamanhos)
          throw new ErroApi(erro.status, { codigo: erro.codigo, mensagem: erro.message, campos })
        }
        throw erro
      })
      recomecar(valoresDoClube(salvo), salvo.versao)
      cliente.setQueryData(chaves.clube, salvo)
      avisar('Assinaturas salvas')
    },
  })
  const { ref, campo, erroDe, falha, mudou, ocupado, aoEnviar, recomecar } = formulario
  const { control, setValue, clearErrors } = formulario
  const valores = useWatch({ control }) as ClubeNoFormulario
  const erroDeLigar = erroDe('ativo')

  async function atualizar() {
    const novo = await cliente.fetchQuery({ ...consultaDoClube, staleTime: 0 })
    recomecar(valoresDoClube(novo), novo.versao)
  }

  function tamanho(letra: TamanhoDoClube, titulo: string) {
    const { oferecer } = valores[letra]
    return (
      <fieldset key={letra} className="grid gap-3.5 border-t border-linha pt-3.5">
        <legend className="float-left font-bold">{titulo}</legend>
        <div className="clear-both flex min-h-11 items-center justify-between gap-3">
          <label htmlFor={`${id}-${letra}`} className="flex-1 py-2">
            Oferecer
          </label>
          <Chave
            id={`${id}-${letra}`}
            aria-label={`Oferecer: ${titulo}`}
            ligada={oferecer}
            aoMudar={(ligada) => {
              setValue(`${letra}.oferecer`, ligada, { shouldDirty: true })
              clearErrors(['ativo', letra])
            }}
          />
        </div>
        {oferecer && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,190px),1fr))] items-start gap-3.5">
            <Campo rotulo="Nome" maxLength={30} autoComplete="off" {...campo(`${letra}.nome`)} />
            <Campo
              rotulo="Explicação"
              maxLength={40}
              placeholder="Para a mesa de cabeceira"
              autoComplete="off"
              {...campo(`${letra}.apoio`)}
            />
            <Campo
              rotulo="Preço por entrega"
              inputMode="decimal"
              maxLength={12}
              placeholder="119,00"
              autoComplete="off"
              {...campo(`${letra}.preco`)}
            />
          </div>
        )}
      </fieldset>
    )
  }

  return (
    <form ref={ref} noValidate className="grid gap-[18px]" onSubmit={(evento) => void aoEnviar(evento)}>
      <div>
        <div className="flex min-h-12 items-center justify-between gap-3">
          <label htmlFor={`${id}-ativo`} className="flex-1 py-2 font-bold">
            Oferecer assinatura na loja
          </label>
          <Chave
            id={`${id}-ativo`}
            ligada={valores.ativo}
            aria-invalid={erroDeLigar ? true : undefined}
            aria-describedby={erroDeLigar ? `${id}-erro` : undefined}
            aoMudar={(ligada) => {
              setValue('ativo', ligada, { shouldDirty: true })
              clearErrors('ativo')
            }}
          />
        </div>
        {erroDeLigar && (
          <p id={`${id}-erro`} className="text-mini font-semibold text-erro">
            {erroDeLigar}
          </p>
        )}
        {!valores.ativo && (
          <p className="text-apoio text-suave">Hoje os clientes não veem esta parte.</p>
        )}
      </div>
      {TAMANHOS.map(({ id: letra, titulo }) => tamanho(letra, titulo))}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,190px),1fr))] items-start gap-3.5 border-t border-linha pt-3.5">
        <Campo
          rotulo="Desconto toda semana, em %"
          inputMode="numeric"
          maxLength={2}
          autoComplete="off"
          {...campo('descontoSemanal')}
        />
        <Campo
          rotulo="Desconto a cada 15 dias, em %"
          inputMode="numeric"
          maxLength={2}
          autoComplete="off"
          {...campo('descontoQuinzenal')}
        />
      </div>
      <Previa valores={valores} />
      <FalhaAoSalvar falha={falha} mudou={mudou} atualizar={atualizar} />
      <Botao type="submit" ocupado={ocupado} textoOcupado="Salvando" className="justify-self-start">
        Salvar assinaturas
      </Botao>
      <SairSemSalvar mudou={mudou} />
    </form>
  )
}

export function Assinaturas() {
  useTituloDoPainel('Assinaturas de flores')
  const consulta = useQuery(consultaDoClube)
  return (
    <>
      <h1>Assinaturas de flores</h1>
      <div className="mt-6 grid grid-cols-2 items-start gap-6 max-[1001px]:grid-cols-1">
        <section className={caixa} aria-label="O que a loja oferece">
          <Dados
            consulta={consulta}
            esqueleto={
              <div className="grid gap-[18px]">
                <Esqueleto className="h-12" />
                <Esqueleto className="h-[150px]" />
                <Esqueleto className="h-[150px]" />
                <Esqueleto className="h-[120px]" />
              </div>
            }
          >
            {(clube) => <Formulario clube={clube} />}
          </Dados>
        </section>
        <section className="grid content-start gap-[18px]" aria-labelledby="com-assinatura">
          <h2 id="com-assinatura">Pedidos com assinatura</h2>
          <PedidosEmPaginas
            chave={chaves.pedidosComAssinatura}
            filtro={{ periodo: 'TUDO', assinatura: true }}
            vazio={() => <p>Nenhuma assinatura ainda.</p>}
          />
          <p className="text-apoio text-suave">
            Os dados de quem comprou estão na conversa do WhatsApp.
          </p>
        </section>
      </div>
    </>
  )
}
