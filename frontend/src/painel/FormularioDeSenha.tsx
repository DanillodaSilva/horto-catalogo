import { useQueryClient } from '@tanstack/react-query'
import { trocarSenha } from '../api/acesso'
import { chaves } from '../api/chaves'
import { ErroApi } from '../api/cliente'
import { avisar } from '../componentes/avisar'
import { Botao } from '../componentes/Botao'
import { CampoSenha } from '../componentes/Campo'
import { FalhaAoSalvar } from '../gestao/FalhaAoSalvar'
import { esquemaDaSenha } from './senha'
import { useFormulario } from '../gestao/useFormulario'

const VAZIO = { senhaAtual: '', senhaNova: '', repetida: '' }

/** Mesmos campos no primeiro acesso e em Minha conta. A senha atual é sempre pedida. */
export function FormularioDeSenha({
  email,
  provisoria = false,
}: {
  email: string
  provisoria?: boolean
}) {
  const cliente = useQueryClient()
  const { ref, campo, falha, ocupado, aoEnviar, recomecar } = useFormulario({
    esquema: esquemaDaSenha,
    valores: VAZIO,
    campos: { senhaAtual: 'senhaAtual', senhaNova: 'senhaNova' },
    enviar: async ({ senhaAtual, senhaNova }) => {
      const eu = await trocarSenha(senhaAtual, senhaNova).catch((erro: unknown) => {
        if (erro instanceof ErroApi && erro.campos.senhaAtual) {
          erro.campos.senhaAtual = `A senha ${provisoria ? 'provisória' : 'atual'} não confere.`
        }
        throw erro
      })
      recomecar(VAZIO)
      avisar('Senha trocada')
      // No primeiro acesso, é isto que abre o resto do painel.
      cliente.setQueryData(chaves.eu, eu)
    },
  })

  return (
    <form ref={ref} noValidate onSubmit={(evento) => void aoEnviar(evento)} className="grid gap-[18px]">
      {/* Para o gerenciador de senhas saber de quem é a senha nova. */}
      <input type="text" autoComplete="username" value={email} readOnly hidden />
      <CampoSenha
        rotulo={provisoria ? 'Senha provisória' : 'Senha atual'}
        autoComplete="current-password"
        {...campo('senhaAtual')}
      />
      <CampoSenha
        rotulo="Nova senha"
        autoComplete="new-password"
        apoio="Use pelo menos 10 caracteres."
        {...campo('senhaNova')}
      />
      <CampoSenha
        rotulo="Repita a nova senha"
        autoComplete="new-password"
        {...campo('repetida')}
      />
      <FalhaAoSalvar falha={falha} mudou={false} />
      <Botao
        type="submit"
        variante={provisoria ? 'cheio' : 'contorno'}
        ocupado={ocupado}
        textoOcupado="Salvando"
        className={provisoria ? undefined : 'justify-self-start'}
      >
        {provisoria ? 'Salvar e entrar' : 'Trocar senha'}
      </Botao>
    </form>
  )
}
