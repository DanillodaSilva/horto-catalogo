import { useQueryClient } from '@tanstack/react-query'
import { Flower2 } from 'lucide-react'
import { useState } from 'react'
import { Navigate } from 'react-router'
import { entrar } from '../../api/acesso'
import { ErroApi } from '../../api/cliente'
import { mensagemDoErro } from '../../api/erros'
import { Aviso } from '../../componentes/Aviso'
import { Botao } from '../../componentes/Botao'
import { Campo, CampoSenha } from '../../componentes/Campo'
import { Carregando, Esqueleto } from '../../componentes/Carregando'
import { caixa } from '../../componentes/estilos'
import { Icone } from '../../componentes/Icone'
import { z } from '../../config/zod'
import { sessaoTerminou, trocarSessao, useEu } from '../sessao'
import { useFormulario } from '../useFormulario'
import { useTituloDoAdmin } from '../useTituloDoAdmin'

const esquema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: 'Escreva o seu e-mail.', abort: true })
    .pipe(z.email('Coloque um e-mail válido.')),
  senha: z.string().min(1, 'Escreva a sua senha.'),
})

function Formulario({ terminou }: { terminou: boolean }) {
  const cliente = useQueryClient()
  const { ref, campo, falha, ocupado, aoEnviar, setValue, setFocus } = useFormulario({
    esquema,
    valores: { email: '', senha: '' },
    campos: { email: 'email', senha: 'senha' },
    enviar: async ({ email, senha }) => {
      try {
        trocarSessao(cliente, await entrar(email, senha))
      } catch (erro) {
        if (erro instanceof ErroApi && erro.codigo === 'CREDENCIAIS_INVALIDAS') {
          setValue('senha', '')
          setFocus('senha')
        }
        throw erro
      }
    },
  })

  return (
    <form ref={ref} noValidate onSubmit={(evento) => void aoEnviar(evento)} className="grid gap-[18px]">
      {terminou && !falha && <Aviso tom="atencao">Sua sessão terminou. Entre de novo.</Aviso>}
      <Campo
        rotulo="E-mail"
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        {...campo('email')}
      />
      <CampoSenha rotulo="Senha" autoComplete="current-password" {...campo('senha')} />
      {falha != null && (
        <Aviso tom="erro">
          {mensagemDoErro(
            falha,
            'Não deu para entrar. Tente de novo.',
            'Sem internet. Confira a conexão.',
          )}
        </Aviso>
      )}
      <Botao type="submit" ocupado={ocupado} textoOcupado="Entrando">
        Entrar
      </Botao>
    </form>
  )
}

export function Entrar() {
  useTituloDoAdmin('Entrar')
  const cliente = useQueryClient()
  // A consulta também traz o cookie de CSRF antes do primeiro envio.
  const { data: eu, isPending } = useEu()
  const [terminou] = useState(() => sessaoTerminou(cliente))
  if (eu) return <Navigate to="/" replace />

  return (
    <main className="px-margem py-7">
      <div className="mx-auto max-w-acesso">
        <div className={caixa}>
          <div className="flex items-center gap-3">
            <span className="grid size-[42px] flex-none place-items-center rounded-full bg-botao text-texto-botao">
              <Icone de={Flower2} />
            </span>
            <h1 className="text-[29px]">Administração geral</h1>
          </div>
          {isPending ? (
            <Carregando>
              <div className="grid gap-[18px]">
                <Esqueleto className="h-[50px]" />
                <Esqueleto className="h-[50px]" />
                <Esqueleto className="h-12" />
              </div>
            </Carregando>
          ) : (
            <Formulario terminou={terminou} />
          )}
        </div>
      </div>
    </main>
  )
}
