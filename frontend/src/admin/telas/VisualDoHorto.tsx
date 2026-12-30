import { useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useWatch } from 'react-hook-form'
import { enviarFotoDoHorto, salvarVisual } from '../../api/admin'
import type { Cores, HortoDetalhe, Modelo } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { Area, Campo } from '../../componentes/Campo'
import { BotaoDeFoto } from '../../componentes/EscolhaDeFoto'
import { caixa } from '../../componentes/estilos'
import { Confirmacao } from '../../componentes/Confirmacao'
import { SairSemSalvar } from '../../componentes/SairSemSalvar'
import { Voltar } from '../../componentes/Voltar'
import { ESTILOS, NOMES_DAS_CORES } from '../../tema/estilos'
import { avaliarLeitura } from '../../tema/contraste'
import { juntar } from '../../util/texto'
import { ComHorto } from '../ComHorto'
import { consultaDoHorto, mudarHorto, useIdDaRota } from '../consultas'
import { DominioProprio } from '../DominioProprio'
import { EscolhaDeCores, EscolhaDeEstilo, EscolhaDeLetra } from '../Escolhas'
import { FalhaAoSalvar } from '../../gestao/FalhaAoSalvar'
import { corpoDasCores, esquemaDoVisual, valoresDoVisual } from '../horto'
import { Previa } from '../Previa'
import { useFormulario } from '../../gestao/useFormulario'
import { useTituloDoAdmin } from '../useTituloDoAdmin'

/** O que fica difícil de ler por causa de cada cor. As outras não levam texto. */
const TEXTO_DE_CADA_COR: Partial<Record<keyof Cores, string>> = {
  faixa: 'o texto das faixas',
  botao: 'o texto dos botões',
  preco: 'os links nos cartões',
  texto: 'os textos da página',
  abertura: 'o texto da abertura',
}

function Leitura({ cores }: { cores: Cores }) {
  const ruins = avaliarLeitura(cores)
  const lista = NOMES_DAS_CORES.filter(({ cor }) => ruins[cor])
  const textos = lista.map(({ cor }) => TEXTO_DE_CADA_COR[cor] ?? '').filter(Boolean)
  const plural = textos.length > 1 || textos[0]?.startsWith('os ')
  return (
    <div aria-live="polite">
      {lista.length === 0 ? (
        <p className="text-apoio text-suave">Leitura boa em textos, botões e títulos.</p>
      ) : (
        <p className="text-apoio text-erro">
          <b>Não dá para salvar assim:</b> {juntar(textos)}{' '}
          {plural ? 'ficam difíceis' : 'fica difícil'} de ler. Mude{' '}
          {juntar(lista.map(({ nome }) => `"${nome}"`))}.
        </p>
      )}
    </div>
  )
}

function CoresSoltas({ cores, aoMudar }: { cores: Cores; aoMudar: (cores: Cores) => void }) {
  return (
    <details>
      <summary className="flex min-h-11 items-center gap-2 font-bold text-preco underline underline-offset-4">
        Cores soltas
      </summary>
      <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,170px),1fr))] gap-2.5">
        {NOMES_DAS_CORES.map(({ cor, nome }) => (
          <label key={cor} className="flex cursor-pointer items-center gap-2.5 leading-tight">
            <input
              type="color"
              value={cores[cor]}
              onChange={(evento) => aoMudar({ ...cores, [cor]: evento.target.value })}
              className="h-11 w-[50px] flex-none rounded-miniatura border border-contorno bg-papel p-0.5"
            />
            {nome}
          </label>
        ))}
      </div>
    </details>
  )
}

/** Nestes, a primeira tela mostra os produtos; a capa só entra quando eles não têm foto. */
const SEM_CAPA_NO_ALTO: readonly Modelo[] = ['CORES', 'RODA']
const COM_FORMAS_PROPRIAS: readonly Modelo[] = ['CORES', 'TRACO', 'RODA']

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
        modelo: visual.modelo,
        cores: corpoDasCores(visual.cores),
        letra: visual.letra,
        cantos: visual.cantos,
        capaId: visual.capaId,
        logoId: visual.logoId,
        frase: visual.frase,
        apoio: visual.apoio,
        sobre: visual.sobre,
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
  const { modelo, cores, letra, cantos, capaId, logoId } = visual
  // Trocou o estilo: falta dizer se as cores e a letra vão junto.
  const [perguntando, setPerguntando] = useState(false)
  const ruim = Object.keys(avaliarLeitura(cores)).length > 0
  const erroDasCores = erroDe('cores')
  const erroDaFoto = erroDe('capaId') ?? erroDe('logoId')

  function mudarCores(novas: Cores) {
    setValue('cores', novas, { shouldDirty: true })
    clearErrors('cores')
  }

  function mudarEstilo(novo: Modelo) {
    setValue('modelo', novo, { shouldDirty: true })
    setPerguntando(true)
  }

  function usarAsDoEstilo() {
    const doEstilo = ESTILOS[modelo]
    mudarCores(doEstilo.cores)
    setValue('letra', doEstilo.letra, { shouldDirty: true })
    setValue('cantos', doEstilo.cantos, { shouldDirty: true })
    setPerguntando(false)
  }

  function mudarFoto(nome: 'capaId' | 'logoId', foto: string | null) {
    setValue(nome, foto, { shouldDirty: true })
    clearErrors(nome)
  }

  async function atualizar() {
    const novo = await cliente.fetchQuery({ ...consultaDoHorto(horto.id), staleTime: 0 })
    recomecar(valoresDoVisual(novo.visual), novo.visual.versao)
  }

  return (
    <div className="g-editor">
      <div className="grid gap-[18px]">
        <form
          ref={ref}
          noValidate
          className={`${caixa} gap-7!`}
          onSubmit={(evento) => void aoEnviar(evento)}
        >
          <EscolhaDeEstilo valor={modelo} aoMudar={mudarEstilo} />
          <fieldset className="grid gap-2.5">
            <legend className="mb-2 font-bold">Cores</legend>
            <EscolhaDeCores valor={cores} aoMudar={mudarCores} />
            <CoresSoltas cores={cores} aoMudar={mudarCores} />
            {erroDasCores && <p className="text-mini font-semibold text-erro">{erroDasCores}</p>}
            <Leitura cores={cores} />
          </fieldset>
          <EscolhaDeLetra
            valor={letra}
            aoMudar={(nova) => setValue('letra', nova, { shouldDirty: true })}
          />
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={`${id}-cantos`} className="font-bold">
                Cantos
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
              aria-describedby={COM_FORMAS_PROPRIAS.includes(modelo) ? `${id}-formas` : undefined}
              onChange={(evento) =>
                setValue('cantos', Number(evento.target.value), { shouldDirty: true })
              }
              className="h-11 w-full accent-preco"
            />
            {COM_FORMAS_PROPRIAS.includes(modelo) && (
              <p id={`${id}-formas`} className="text-apoio text-suave">
                Este estilo tem formas próprias que não mudam.
              </p>
            )}
          </div>
          <fieldset className="grid gap-[18px]">
            <legend className="sr-only">Textos</legend>
            <Campo
              rotulo="Frase da abertura"
              maxLength={60}
              autoComplete="off"
              apoio={
                modelo === 'NOITE'
                  ? 'Neste estilo, o letreiro mostra o nome da loja, e a frase aparece mais abaixo.'
                  : undefined
              }
              {...campo('frase')}
            />
            <Campo rotulo="Apoio" maxLength={120} autoComplete="off" {...campo('apoio')} />
            <Area rotulo="Sobre a loja" rows={3} maxLength={300} {...campo('sobre')} />
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-bold">Imagens</legend>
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
            {SEM_CAPA_NO_ALTO.includes(modelo) && (
              <p className="text-apoio text-suave">
                Capa: aparece quando faltam produtos com foto.
              </p>
            )}
            {erroDaFoto && <p className="text-mini font-semibold text-erro">{erroDaFoto}</p>}
          </fieldset>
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
      <Confirmacao
        aberta={perguntando}
        titulo="Usar as cores e a letra deste estilo?"
        texto="As suas cores, a letra e os cantos de agora saem do formulário. Nada muda na loja antes de salvar."
        acao="Usar as do estilo"
        voltar="Manter as minhas"
        aoConfirmar={usarAsDoEstilo}
        aoVoltar={() => setPerguntando(false)}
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
          <Voltar para="/">Hortos</Voltar>
          <h1 className="wrap-anywhere">Visual de {horto.nome}</h1>
          <Editor key={horto.id} horto={horto} />
        </>
      )}
    </ComHorto>
  )
}
