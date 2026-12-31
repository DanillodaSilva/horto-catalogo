import { useQueryClient } from '@tanstack/react-query'
import { Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { alterarHorto, gerarSenha } from '../../api/admin'
import { mensagemDoErro } from '../../api/erros'
import type { HortoDetalhe } from '../../api/tipos'
import { avisar, avisarCopia } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { Confirmacao } from '../../componentes/Confirmacao'
import { caixa } from '../../componentes/estilos'
import { SairSemSalvar } from '../../componentes/SairSemSalvar'
import { Voltar } from '../../componentes/Voltar'
import { copiar } from '../../util/copiar'
import { semHttps } from '../../util/texto'
import { CamposDaLoja } from '../CamposDaLoja'
import { ComHorto } from '../ComHorto'
import { consultaDoHorto, mudarHorto, useIdDaRota } from '../consultas'
import { FalhaAoSalvar } from '../../gestao/FalhaAoSalvar'
import { CAMPOS_DA_LOJA, esquemaDosDados, textoDoAcesso, valoresDosDados } from '../horto'
import { SenhaProvisoria } from '../SenhaProvisoria'
import { useFormulario } from '../../gestao/useFormulario'
import { useTituloDoAdmin } from '../useTituloDoAdmin'

function DadosDaLoja({
  horto,
  aoMudar,
}: {
  horto: HortoDetalhe
  aoMudar: (mudou: boolean) => void
}) {
  const cliente = useQueryClient()
  const formulario = useFormulario({
    esquema: esquemaDosDados,
    valores: valoresDosDados(horto),
    versao: horto.versao,
    campos: CAMPOS_DA_LOJA,
    enviar: async (dados, versao) => {
      const salvo = await alterarHorto(horto.id, {
        nome: dados.nome,
        cidade: dados.cidade,
        whatsapp: dados.whatsapp,
        email: dados.email,
        versao: versao ?? horto.versao,
      })
      recomecar(valoresDosDados(salvo), salvo.versao)
      mudarHorto(cliente, horto.id, salvo)
      avisar('Dados salvos')
    },
  })
  const { ref, campo, falha, mudou, ocupado, aoEnviar, recomecar } = formulario
  useEffect(() => aoMudar(mudou), [aoMudar, mudou])

  async function atualizar() {
    const novo = await cliente.fetchQuery({ ...consultaDoHorto(horto.id), staleTime: 0 })
    recomecar(valoresDosDados(novo), novo.versao)
  }

  return (
    <form ref={ref} noValidate className={caixa} onSubmit={(evento) => void aoEnviar(evento)}>
      <h2 className="text-h3">Dados da loja</h2>
      <CamposDaLoja campo={campo} />
      <div>
        <p className="font-bold">Endereço incluso</p>
        <p className="wrap-anywhere">{semHttps(horto.enderecoIncluso)}</p>
        <p className="text-apoio text-suave">O endereço incluso não muda.</p>
      </div>
      <FalhaAoSalvar falha={falha} mudou={mudou} atualizar={atualizar} />
      <Botao type="submit" ocupado={ocupado} textoOcupado="Salvando" className="justify-self-start">
        Salvar dados
      </Botao>
    </form>
  )
}

function Acesso({
  horto,
  senha,
  aoGerar,
  aoCopiar,
}: {
  horto: HortoDetalhe
  senha: string | null
  aoGerar: (senha: string) => void
  aoCopiar: () => void
}) {
  const [aberta, setAberta] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function gerar() {
    setOcupado(true)
    setErro(null)
    try {
      const { senhaProvisoria } = await gerarSenha(horto.id)
      aoGerar(senhaProvisoria)
      setAberta(false)
    } catch (motivo) {
      setErro(
        mensagemDoErro(
          motivo,
          'Não deu para gerar a senha. Tente de novo.',
          'Sem internet. Confira a conexão.',
        ),
      )
    } finally {
      setOcupado(false)
    }
  }

  async function copiarAcesso(provisoria: string) {
    const certo = await copiar(textoDoAcesso(horto, provisoria))
    avisarCopia(certo, 'Acesso copiado')
    if (certo) aoCopiar()
  }

  return (
    <section className={caixa} aria-labelledby="acesso">
      <h2 id="acesso" className="text-h3">
        Acesso
      </h2>
      <p>Se o horto perdeu a senha, gere outra e envie para ele.</p>
      {senha && (
        <div
          role="status"
          className="grid justify-items-start gap-3.5 rounded-[22px] bg-faixa p-[18px] text-texto-faixa"
        >
          <SenhaProvisoria senha={senha} aoCopiar={aoCopiar} />
          <Botao icone={Copy} onClick={() => void copiarAcesso(senha)}>
            Copiar acesso
          </Botao>
        </div>
      )}
      <Botao variante="contorno" className="justify-self-start" onClick={() => setAberta(true)}>
        Gerar nova senha provisória
      </Botao>
      <Confirmacao
        aberta={aberta}
        titulo="Gerar nova senha provisória?"
        texto="A senha atual para de funcionar e quem está no painel precisa entrar de novo."
        acao="Gerar senha"
        ocupado={ocupado}
        textoOcupado="Gerando"
        erro={erro}
        aoConfirmar={() => void gerar()}
        aoVoltar={() => {
          setAberta(false)
          setErro(null)
        }}
      />
    </section>
  )
}

function Conteudo({
  horto,
  senha,
  aoGerar,
}: {
  horto: HortoDetalhe
  senha: string | null
  aoGerar: (senha: string) => void
}) {
  const [mudou, setMudou] = useState(false)
  const [copiou, setCopiou] = useState(false)
  const senhaSolta = senha !== null && !copiou
  return (
    <div className="grid max-w-estreita gap-[18px]">
      <div>
        <Voltar para="/">Hortos</Voltar>
        <h1 className="wrap-anywhere">Dados de {horto.nome}</h1>
      </div>
      <DadosDaLoja horto={horto} aoMudar={setMudou} />
      <Acesso
        horto={horto}
        senha={senha}
        aoGerar={(nova) => {
          setCopiou(false)
          aoGerar(nova)
        }}
        aoCopiar={() => setCopiou(true)}
      />
      {/* O roteador só segura a saída por um lugar de cada vez: a senha vem primeiro. */}
      {senhaSolta ? (
        <SairSemSalvar
          mudou
          titulo="Você já guardou a senha?"
          texto={`Ela não aparece de novo. Se perder, gere outra em Dados e acesso.${
            mudou ? ' O que você mudou nos dados também será perdido.' : ''
          }`}
          acao="Já guardei"
          perigo={false}
        />
      ) : (
        <SairSemSalvar mudou={mudou} />
      )}
    </div>
  )
}

export function DadosDoHorto() {
  useTituloDoAdmin('Dados e acesso')
  const id = useIdDaRota()
  // Só aqui, na memória da tela: some ao sair ou recarregar.
  const [senha, setSenha] = useState<string | null>(null)
  return (
    <ComHorto id={id} parado={senha !== null}>
      {(horto) => <Conteudo key={horto.id} horto={horto} senha={senha} aoGerar={setSenha} />}
    </ComHorto>
  )
}
