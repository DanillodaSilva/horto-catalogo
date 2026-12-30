import { useQueryClient } from '@tanstack/react-query'
import { Flower2 } from 'lucide-react'
import { useState } from 'react'
import { Navigate } from 'react-router'
import { entrar } from '../api/acesso'
import { ErroApi } from '../api/cliente'
import { mensagemDoErro } from '../api/erros'
import { Aviso } from '../componentes/Aviso'
import { Botao } from '../componentes/Botao'
import { Campo, CampoSenha } from '../componentes/Campo'
import { Carregando, Esqueleto } from '../componentes/Carregando'
import { caixa } from '../componentes/estilos'
import { Icone } from '../componentes/Icone'
import { z } from '../config/zod'
import { lerSaida, trocarSessao, useEu } from './sessao'
import { useFormulario } from './useFormulario'

const esquema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: 'Escreva o seu e-mail.', abort: true })
    .pipe(z.email('Coloque um e-mail válido.')),
  senha: z.string().min(1, 'Escreva a sua senha.'),
})

function Formulario({
  sessaoTerminou,
  aoSuspender,
  apoio,
  aviso,
}: {
  sessaoTerminou: boolean
  aoSuspender: () => void
  apoio?: string
  aviso: string
}) {
  const cliente = useQueryClient()
  const { ref, campo, falha, ocupado, aoEnviar, setValue, setFocus } = useFormulario({
    esquema,
    valores: { email: '', senha: '' },
    campos: { email: 'email', senha: 'senha' },
    enviar: async ({ email, senha }) => {
      try {
        trocarSessao(cliente, await entrar(email, senha))
      } catch (erro) {
        if (erro instanceof ErroApi && erro.codigo === 'LOJA_SUSPENSA') return aoSuspender()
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
      {sessaoTerminou && !falha && (
        <Aviso tom="atencao">Sua sessão terminou. Entre de novo.</Aviso>
      )}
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
      <div className="grid gap-2 text-apoio text-suave">
        {apoio && <p>{apoio}</p>}
        <p>{aviso}</p>
      </div>
    </form>
  )
}

/** Tela de entrar do painel e do admin. Suspensão só existe no painel. */
export function TelaDeEntrar({
  titulo,
  apoio,
  aviso,
}: {
  titulo: string
  apoio?: string
  /** Diz de quem é este endereço. Sempre visível e sem link. */
  aviso: string
}) {
  const cliente = useQueryClient()
  // A consulta também traz o cookie de CSRF antes do primeiro envio.
  const { data: eu, isPending } = useEu()
  const [saida] = useState(() => lerSaida(cliente))
  const [suspensa, setSuspensa] = useState(saida === 'SUSPENSA')
  if (eu) return <Navigate to="/" replace />

  return (
    <main className="px-margem py-7">
      <div className="mx-auto max-w-acesso">
        <div className={caixa}>
          <div className="flex items-center gap-3">
            <span className="grid size-[42px] flex-none place-items-center rounded-full bg-botao text-texto-botao">
              <Icone de={Flower2} />
            </span>
            <h1 className="text-[29px]">{titulo}</h1>
          </div>
          {suspensa ? (
            <>
              <p role="alert">O acesso desta loja está suspenso. Fale com o suporte.</p>
              <Botao
                variante="texto"
                className="justify-self-start"
                onClick={() => setSuspensa(false)}
              >
                Voltar
              </Botao>
            </>
          ) : isPending ? (
            <Carregando>
              <div className="grid gap-[18px]">
                <Esqueleto className="h-[50px]" />
                <Esqueleto className="h-[50px]" />
                <Esqueleto className="h-[46px]" />
              </div>
            </Carregando>
          ) : (
            <Formulario
              sessaoTerminou={saida === 'SESSAO'}
              aoSuspender={() => setSuspensa(true)}
              apoio={apoio}
              aviso={aviso}
            />
          )}
        </div>
      </div>
    </main>
  )
}
