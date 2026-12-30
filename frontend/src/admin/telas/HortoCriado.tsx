import { Copy } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { HortoDetalhe } from '../../api/tipos'
import { avisarCopia } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { estiloDoBotao } from '../../componentes/estilos'
import { SairSemSalvar } from '../../componentes/SairSemSalvar'
import { linkDoPainel } from '../../config/enderecos'
import { copiar } from '../../util/copiar'
import { semHttps } from '../../util/texto'
import { ComHorto } from '../ComHorto'
import { useIdDaRota } from '../consultas'
import { textoDoAcesso } from '../horto'
import { useSenhaGuardada } from '../senhaNova'
import { SenhaProvisoria } from '../SenhaProvisoria'
import { useTituloDoAdmin } from '../useTituloDoAdmin'

function Item({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <p className="text-apoio text-suave">{rotulo}</p>
      <p className="font-semibold wrap-anywhere">{valor}</p>
    </div>
  )
}

function Conteudo({ horto, senha }: { horto: HortoDetalhe; senha: string | undefined }) {
  const [copiou, setCopiou] = useState(false)

  async function copiarAcesso(provisoria: string) {
    const certo = await copiar(textoDoAcesso(horto, provisoria))
    avisarCopia(certo, 'Acesso copiado')
    if (certo) setCopiou(true)
  }

  return (
    <div className="grid max-w-estreita gap-[18px]">
      <h1 className="wrap-anywhere">{horto.nome} está criado</h1>
      <p>
        Entregue estes dados ao dono do horto. Com eles, ele entra no painel e cadastra os produtos.
      </p>
      <div className="grid justify-items-start gap-3.5 rounded-[22px] bg-faixa p-[18px] text-texto-faixa">
        <Item rotulo="Link da loja" valor={semHttps(horto.endereco)} />
        <Botao
          variante="contorno"
          icone={Copy}
          onClick={() =>
            void copiar(horto.endereco).then((certo) => avisarCopia(certo, 'Link copiado'))
          }
        >
          Copiar link
        </Botao>
        <Item rotulo="Painel" valor={semHttps(linkDoPainel())} />
        <Item rotulo="Login" valor={horto.email} />
        {senha ? (
          <SenhaProvisoria senha={senha} aoCopiar={() => setCopiou(true)} />
        ) : (
          <div>
            <p className="text-apoio text-suave">Senha provisória</p>
            <p>A senha não aparece de novo. Se precisar, gere outra em Dados e acesso.</p>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {senha ? (
          <Botao icone={Copy} onClick={() => void copiarAcesso(senha)}>
            Copiar acesso
          </Botao>
        ) : (
          <Link to={`/hortos/${horto.id}/dados`} className={estiloDoBotao()}>
            Dados e acesso
          </Link>
        )}
        <Link to={`/hortos/${horto.id}/visual`} className={estiloDoBotao('contorno')}>
          Mudar visual
        </Link>
        <Link to="/" className={estiloDoBotao('texto')}>
          Hortos
        </Link>
      </div>
      <SairSemSalvar
        mudou={senha !== undefined && !copiou}
        titulo="Você já guardou a senha?"
        texto="Ela não aparece de novo. Se perder, gere outra em Dados e acesso."
        acao="Já guardei"
        perigo={false}
      />
    </div>
  )
}

export function HortoCriado() {
  useTituloDoAdmin('Horto criado')
  const id = useIdDaRota()
  const senha = useSenhaGuardada(id)
  return (
    <ComHorto id={id} parado={senha !== undefined}>
      {(horto) => <Conteudo horto={horto} senha={senha} />}
    </ComHorto>
  )
}
