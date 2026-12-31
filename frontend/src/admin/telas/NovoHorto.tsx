import { useQueryClient } from '@tanstack/react-query'
import type { ChangeEvent } from 'react'
import { useRef } from 'react'
import { useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { criarHorto } from '../../api/admin'
import { chaves } from '../../api/chaves'
import type { Modelo } from '../../api/tipos'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { caixa, classes, estiloDoBotao } from '../../componentes/estilos'
import { SairSemSalvar } from '../../componentes/SairSemSalvar'
import { SEM_PERGUNTAR } from '../../componentes/semPerguntar'
import { Voltar } from '../../componentes/Voltar'
import { enderecoIncluso } from '../../config/enderecos'
import { ESTILOS } from '../../tema/estilos'
import { sugerirSlug } from '../../util/slug'
import { CamposDaLoja } from '../CamposDaLoja'
import { EscolhaDeEstilo } from '../Escolhas'
import { FalhaAoSalvar } from '../../gestao/FalhaAoSalvar'
import { CAMPOS_DA_LOJA, corpoDasCores, esquemaDoHortoNovo, valoresDosDados } from '../horto'
import { guardarSenha } from '../senhaNova'
import { useFormulario } from '../../gestao/useFormulario'
import { useTituloDoAdmin } from '../useTituloDoAdmin'

const VALORES = {
  ...valoresDosDados(),
  slug: '',
  modelo: 'PETALA' as Modelo,
}

/** Tira acento, espaço e maiúscula enquanto a pessoa digita, sem perder o lugar do cursor. */
function limparSlug(campo: HTMLInputElement) {
  const limpo = sugerirSlug(campo.value)
  if (limpo === campo.value) return
  const cursor = sugerirSlug(campo.value.slice(0, campo.selectionStart ?? undefined)).length
  campo.value = limpo
  campo.setSelectionRange(cursor, cursor)
}

export function NovoHorto() {
  useTituloDoAdmin('Novo horto')
  const cliente = useQueryClient()
  const navegar = useNavigate()
  const escolheuEndereco = useRef(false)

  const formulario = useFormulario({
    esquema: esquemaDoHortoNovo,
    valores: VALORES,
    campos: { ...CAMPOS_DA_LOJA, slug: 'slug' },
    enviar: async (dados) => {
      const { horto, senhaProvisoria } = await criarHorto({
        nome: dados.nome,
        cidade: dados.cidade,
        whatsapp: dados.whatsapp,
        email: dados.email,
        slug: dados.slug,
        modelo: dados.modelo,
        // Nasce com as do estilo. Mudam depois, em "Mudar visual".
        cores: corpoDasCores(ESTILOS[dados.modelo].cores),
      })
      cliente.setQueryData(chaves.horto(horto.id), horto)
      guardarSenha(cliente, horto.id, senhaProvisoria)
      void cliente.invalidateQueries({ queryKey: chaves.hortos })
      // replace: "voltar" não pode cair no formulário já enviado.
      void navegar(`/hortos/${horto.id}/criado`, { replace: true, state: SEM_PERGUNTAR })
    },
  })
  const { ref, campo, falha, mudou, ocupado, aoEnviar, setValue, clearErrors, control } = formulario
  const [slug, modelo] = useWatch({ control, name: ['slug', 'modelo'] })
  const campoSlug = campo('slug')

  function ligar(nome: 'nome' | 'cidade' | 'whatsapp' | 'email') {
    const ligado = campo(nome)
    if (nome !== 'nome') return ligado
    return {
      ...ligado,
      onChange: (evento: ChangeEvent<HTMLInputElement>) => {
        void ligado.onChange(evento)
        if (escolheuEndereco.current) return
        setValue('slug', sugerirSlug(evento.target.value), { shouldDirty: true })
        clearErrors('slug')
      },
    }
  }

  return (
    <>
      <Voltar para="/">Hortos</Voltar>
      <h1>Criar horto</h1>
      <p className="mt-2.5 mb-5">Escolha o estilo. As cores mudam depois.</p>
      <form
        ref={ref}
        noValidate
        className={classes(caixa, 'max-w-[860px] gap-6!')}
        onSubmit={(evento) => void aoEnviar(evento)}
      >
        <EscolhaDeEstilo
          valor={modelo}
          aoMudar={(novo) => setValue('modelo', novo, { shouldDirty: true })}
        />
        <div className="grid grid-cols-2 items-start gap-[18px] max-[600px]:grid-cols-1">
          <CamposDaLoja campo={ligar} />
        </div>
        <Campo
          rotulo="Endereço do site"
          maxLength={40}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          apoio={
            <>
              O link será <b className="wrap-anywhere">{enderecoIncluso(slug || 'nomedohorto')}</b>
              <br />
              Este endereço não muda depois de criado.
            </>
          }
          {...campoSlug}
          onChange={(evento) => {
            limparSlug(evento.target)
            // Apagou tudo: volta a acompanhar o nome.
            escolheuEndereco.current = evento.target.value !== ''
            void campoSlug.onChange(evento)
          }}
        />
        <FalhaAoSalvar falha={falha} mudou={mudou} />
        <div className="flex flex-wrap gap-2">
          <Botao type="submit" ocupado={ocupado} textoOcupado="Criando">
            Criar horto
          </Botao>
          <Link to="/" className={estiloDoBotao('contorno')}>
            Cancelar
          </Link>
        </div>
        <SairSemSalvar mudou={mudou} />
      </form>
    </>
  )
}
