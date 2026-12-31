import { Navigate } from 'react-router'
import { caixa, classes } from '../../componentes/estilos'
import { BotaoSair } from '../../gestao/BotaoSair'
import { FormularioDeSenha } from '../FormularioDeSenha'
import { useEu } from '../../gestao/sessao'
import { useTituloDoPainel } from '../useTituloDoPainel'

export function TrocarSenha() {
  useTituloDoPainel('Crie a sua senha')
  const { data: eu } = useEu()
  // Sem resposta ainda, ou senha já trocada: quem decide a tela é a Protegida.
  if (!eu?.trocarSenha) return <Navigate to="/" replace />
  return (
    <main className="px-margem py-7">
      <div className="mx-auto grid max-w-acesso justify-items-center gap-[18px]">
        <div className={classes(caixa, 'w-full')}>
          <h1 className="text-[29px]">Crie a sua senha</h1>
          <p>
            Esta é a primeira vez que você entra. Troque a senha provisória por uma só sua.
          </p>
          <FormularioDeSenha email={eu.email} provisoria />
        </div>
        <BotaoSair />
      </div>
    </main>
  )
}
