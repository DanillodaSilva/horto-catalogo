import { useQueryClient } from '@tanstack/react-query'
import type { ChangeEvent } from 'react'
import { useRef } from 'react'
import { useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { criarHorto } from '../../api/admin'
import { chaves } from '../../api/chaves'
import type { Modelo } from '../../api/tipos'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { caixa, duas } from '../../componentes/estilos'
import { SairSemSalvar } from '../../componentes/SairSemSalvar'
import { SEM_PERGUNTAR } from '../../componentes/semPerguntar'
import { Voltar } from '../../componentes/Voltar'
import { enderecoIncluso } from '../../config/enderecos'
import { ESTILOS } from '../../tema/estilos'
import { sugerirSlug } from '../../util/slug'
import { CamposDaLoja } from '../CamposDaLoja'
import { EscolhaDeCores, EscolhaDeModelo } from '../Escolhas'
import { FalhaAoSalvar } from '../../gestao/FalhaAoSalvar'
import { CAMPOS_DA_LOJA, esquemaDoHortoNovo, valoresDosDados } from '../horto'
import { guardarSenha } from '../senhaNova'
import { useFormulario } from '../../gestao/useFormulario'
import { useTituloDoAdmin } from '../useTituloDoAdmin'

const VALORES = {
  ...valoresDosDados(),
  slug: '',
  cores: ESTILOS.PETALA.cores,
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
      const { horto, senhaProvisoria } = await criarHorto(dados)
      cliente.setQueryData(chaves.horto(horto.id), horto)
      guardarSenha(cliente, horto.id, senhaProvisoria)
      void cliente.invalidateQueries({ queryKey: chaves.hortos })
      // replace: "voltar" não pode cair no formulário já enviado.
      void navegar(`/hortos/${horto.id}/criado`, { replace: true, state: SEM_PERGUNTAR })
    },
  })
  const { ref, campo, falha, mudou, ocupado, aoEnviar, setValue, clearErrors, control } = formulario
  const [slug, cores, modelo] = useWatch({ control, name: ['slug', 'cores', 'modelo'] })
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
      <Voltar para="/">Meus hortos</Voltar>
      <h1>Novo horto</h1>
      <form ref={ref} noValidate className={duas} onSubmit={(evento) => void aoEnviar(evento)}>
        <section className={caixa} aria-labelledby="dados-da-loja">
          <h2 id="dados-da-loja" className="text-h3">
            Dados da loja
          </h2>
          <CamposDaLoja campo={ligar} />
        </section>
        <section className={caixa} aria-labelledby="endereco-e-visual">
          <h2 id="endereco-e-visual" className="text-h3">
            Endereço e visual
          </h2>
          <Campo
            rotulo="Endereço do site"
            maxLength={40}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            apoio={
              <>
                O link será{' '}
                <b className="text-preco wrap-anywhere">{enderecoIncluso(slug || 'nomedohorto')}</b>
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
          <EscolhaDeCores
            titulo="Cores para começar"
            valor={cores}
            aoMudar={(novas) => setValue('cores', novas, { shouldDirty: true })}
          />
          <EscolhaDeModelo
            valor={modelo}
            aoMudar={(novo) => setValue('modelo', novo, { shouldDirty: true })}
          />
          <FalhaAoSalvar falha={falha} mudou={mudou} />
          <Botao type="submit" ocupado={ocupado} textoOcupado="Criando">
            Criar horto
          </Botao>
          <p className="text-apoio text-suave">
            Dá para mudar as cores e o modelo depois, em "Mudar visual".
          </p>
        </section>
        <SairSemSalvar mudou={mudou} />
      </form>
    </>
  )
}
