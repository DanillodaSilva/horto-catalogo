import { useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useWatch } from 'react-hook-form'
import { enviarFotoDoHorto, salvarVisual } from '../../api/admin'
import type { Cores, HortoDetalhe, Letra } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { Area, Campo, Selecao } from '../../componentes/Campo'
import { BotaoDeFoto } from '../../componentes/EscolhaDeFoto'
import { caixa } from '../../componentes/estilos'
import { SairSemSalvar } from '../../componentes/SairSemSalvar'
import { Voltar } from '../../componentes/Voltar'
import { NOMES_DAS_CORES } from '../../tema/combinacoes'
import { avaliarLeitura } from '../../tema/contraste'
import { LETRAS } from '../../tema/letras'
import { juntar } from '../../util/texto'
import { ComHorto } from '../ComHorto'
import { consultaDoHorto, mudarHorto, useIdDaRota } from '../consultas'
import { DominioProprio } from '../DominioProprio'
import { EscolhaDeCores, EscolhaDeModelo } from '../Escolhas'
import { FalhaAoSalvar } from '../../gestao/FalhaAoSalvar'
import { esquemaDoVisual, valoresDoVisual } from '../horto'
import { Previa } from '../Previa'
import { useFormulario } from '../../gestao/useFormulario'
import { useTituloDoAdmin } from '../useTituloDoAdmin'

const OPCOES_DE_LETRA = Object.entries(LETRAS).map(([valor, { nome }]) => ({
  valor: valor as Letra,
  rotulo: nome,
}))

function Leitura({ cores }: { cores: Cores }) {
  const { nivel, pares, escurecer } = avaliarLeitura(cores)
  return (
    <div aria-live="polite" className="mt-2.5">
      {nivel === 'boa' && (
        <p className="text-apoio text-suave">Leitura boa em textos, botões e preços.</p>
      )}
      {nivel === 'dificil' && (
        <p className="text-mini text-erro">
          <b>Difícil de ler:</b> {juntar(pares)}. Deixe uma das cores mais escura.
        </p>
      )}
      {nivel === 'ruim' && (
        <p className="text-mini text-erro">
          <b>Não dá para salvar assim:</b> {juntar(pares)} quase não aparecem. Escureça{' '}
          {juntar(escurecer)}.
        </p>
      )}
    </div>
  )
}

function AjusteDasCores({
  cores,
  erro,
  aoMudar,
}: {
  cores: Cores
  erro: string | undefined
  aoMudar: (cores: Cores) => void
}) {
  return (
    <fieldset>
      <legend className="mb-[7px] font-bold">Ajuste fino das cores</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2">
        {NOMES_DAS_CORES.map(({ cor, nome }) => (
          <label key={cor} className="flex cursor-pointer items-center gap-2.5 text-apoio leading-tight">
            <input
              type="color"
              value={cores[cor]}
              onChange={(evento) => aoMudar({ ...cores, [cor]: evento.target.value })}
              className="h-11 w-[50px] flex-none rounded-miniatura border border-linha bg-papel p-0.5"
            />
            {nome}
          </label>
        ))}
      </div>
      {erro && <p className="mt-[7px] text-mini text-erro">{erro}</p>}
      <Leitura cores={cores} />
    </fieldset>
  )
}

function Editor({ horto }: { horto: HortoDetalhe }) {
  const cliente = useQueryClient()
  const id = useId()
  const [enviandoCapa, setEnviandoCapa] = useState(false)
  const [enviandoLogo, setEnviandoLogo] = useState(false)
  const enviandoFoto = enviandoCapa || enviandoLogo

  const formulario = useFormulario({
    esquema: esquemaDoVisual,
    valores: valoresDoVisual(horto.visual),
    versao: horto.visual.versao,
    campos: {
      frase: 'frase',
      apoio: 'apoio',
      sobre: 'sobre',
      capaId: 'capaId',
      logoId: 'logoId',
      ...Object.fromEntries(NOMES_DAS_CORES.map(({ cor }) => [`cores.${cor}`, 'cores' as const])),
    },
    enviar: async (visual, versao) => {
      const salvo = await salvarVisual(horto.id, {
        ...visual,
        versao: versao ?? horto.visual.versao,
      })
      recomecar(valoresDoVisual(salvo), salvo.versao)
      mudarHorto(cliente, horto.id, { visual: salvo })
      avisar('Visual salvo')
    },
  })
  const { ref, campo, erroDe, falha, mudou, ocupado, aoEnviar, recomecar } = formulario
  const { control, setValue, clearErrors } = formulario
  const visual = useWatch({ control }) as ReturnType<typeof valoresDoVisual>
  const { modelo, cores, cantos, capaId, logoId } = visual
  const ruim = avaliarLeitura(cores).nivel === 'ruim'
  const erroDaFoto = erroDe('capaId') ?? erroDe('logoId')

  function mudarFoto(nome: 'capaId' | 'logoId', foto: string | null) {
    setValue(nome, foto, { shouldDirty: true })
    clearErrors(nome)
  }

  async function atualizar() {
    const novo = await cliente.fetchQuery({ ...consultaDoHorto(horto.id), staleTime: 0 })
    recomecar(valoresDoVisual(novo.visual), novo.visual.versao)
  }

  return (
    // Abaixo de 900, flex: em um grid, a prévia só grudaria dentro da própria linha.
    <div className="mt-[18px] flex flex-col gap-4 editor:grid editor:grid-cols-[minmax(0,1fr)_390px] editor:items-start editor:gap-7">
      <div className="grid gap-[18px]">
        <form
          ref={ref}
          noValidate
          className={`${caixa} max-editor:[&_:is(input,select,textarea,button)]:scroll-mt-[calc(90px+min(300px,38vh))]`}
          onSubmit={(evento) => void aoEnviar(evento)}
        >
          <h2 className="sr-only">Visual</h2>
          <EscolhaDeModelo
            valor={modelo}
            aoMudar={(novo) => setValue('modelo', novo, { shouldDirty: true })}
          />
          <EscolhaDeCores
            titulo="Combinação de cores"
            valor={cores}
            aoMudar={(novas) => {
              setValue('cores', novas, { shouldDirty: true })
              clearErrors('cores')
            }}
          />
          <AjusteDasCores
            cores={cores}
            erro={erroDe('cores')}
            aoMudar={(novas) => {
              setValue('cores', novas, { shouldDirty: true })
              clearErrors('cores')
            }}
          />
          <Selecao rotulo="Letra dos títulos" opcoes={OPCOES_DE_LETRA} {...campo('letra')} />
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={`${id}-cantos`} className="font-bold">
                Cantos arredondados
              </label>
              <output htmlFor={`${id}-cantos`} className="text-apoio text-suave">
                {cantos} px
              </output>
            </div>
            <input
              id={`${id}-cantos`}
              type="range"
              min={0}
              max={26}
              value={cantos}
              aria-valuetext={`${cantos} px`}
              onChange={(evento) =>
                setValue('cantos', Number(evento.target.value), { shouldDirty: true })
              }
              className="h-11 w-full accent-preco"
            />
          </div>
          <Campo rotulo="Frase de abertura" maxLength={60} autoComplete="off" {...campo('frase')} />
          <Campo rotulo="Texto de apoio" maxLength={120} autoComplete="off" {...campo('apoio')} />
          <Area rotulo="Sobre nós" rows={3} maxLength={300} {...campo('sobre')} />
          <div className="flex flex-wrap gap-3">
            <BotaoDeFoto
              nome="capa"
              fotoId={capaId}
              enviar={(foto) => enviarFotoDoHorto(horto.id, foto, 'CAPA')}
              aoMudar={(foto) => mudarFoto('capaId', foto)}
              aoTirar={() => mudarFoto('capaId', null)}
              aoOcupar={setEnviandoCapa}
            />
            <BotaoDeFoto
              nome="logo"
              fotoId={logoId}
              enviar={(foto) => enviarFotoDoHorto(horto.id, foto, 'LOGO')}
              aoMudar={(foto) => mudarFoto('logoId', foto)}
              aoTirar={() => mudarFoto('logoId', null)}
              aoOcupar={setEnviandoLogo}
            />
          </div>
          {erroDaFoto && <p className="text-mini text-erro">{erroDaFoto}</p>}
          <FalhaAoSalvar falha={falha} mudou={mudou} atualizar={atualizar} />
          <div className="flex flex-wrap gap-3">
            <Botao
              type="submit"
              ocupado={ocupado}
              textoOcupado="Salvando"
              disabled={!mudou || ruim || enviandoFoto}
            >
              Salvar visual
            </Botao>
            <Botao
              variante="contorno"
              disabled={!mudou || ocupado || enviandoFoto}
              onClick={() => {
                recomecar(valoresDoVisual(horto.visual), horto.visual.versao)
                avisar('Mudanças descartadas')
              }}
            >
              Descartar
            </Botao>
          </div>
        </form>
        <DominioProprio horto={horto} />
      </div>
      <Previa
        horto={horto}
        visual={{ ...visual, apoio: visual.apoio.trim() || null, sobre: visual.sobre.trim() || null }}
      />
      <SairSemSalvar mudou={mudou || enviandoFoto} />
    </div>
  )
}

export function VisualDoHorto() {
  useTituloDoAdmin('Visual')
  const id = useIdDaRota()
  return (
    <ComHorto id={id}>
      {(horto) => (
        <>
          <Voltar para="/">Meus hortos</Voltar>
          <h1 className="wrap-anywhere">Visual do {horto.nome}</h1>
          <Editor key={horto.id} horto={horto} />
        </>
      )}
    </ComHorto>
  )
}
