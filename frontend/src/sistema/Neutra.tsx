import { Flower2 } from 'lucide-react'
import { estiloDoBotao } from '../componentes/estilos'
import { Icone } from '../componentes/Icone'
import { linkDoPainel } from '../config/enderecos'
import { marca } from '../config/marca'
import { useTitulo } from '../util/titulo'
import { TelaCentral } from './TelaCentral'

export default function Neutra() {
  useTitulo(marca.nome)
  return (
    <TelaCentral>
      <span className="grid size-[62px] place-items-center rounded-full bg-botao text-texto-botao">
        <Icone de={Flower2} tamanho={30} />
      </span>
      <h1>{marca.nome}</h1>
      <p>Catálogo online para floriculturas e hortos.</p>
      <a href={linkDoPainel()} className={estiloDoBotao()}>
        Entrar no painel
      </a>
    </TelaCentral>
  )
}
