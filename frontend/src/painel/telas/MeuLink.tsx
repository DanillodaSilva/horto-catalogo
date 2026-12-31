import { useQuery } from '@tanstack/react-query'
import { Copy } from 'lucide-react'
import { chaves } from '../../api/chaves'
import { buscarLink } from '../../api/painel'
import type { LinkPainel } from '../../api/tipos'
import { avisarCopia } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { Esqueleto } from '../../componentes/Carregando'
import { duas, estiloDoBotao } from '../../componentes/estilos'
import { Foto } from '../../componentes/Foto'
import { Logo } from '../../componentes/Logo'
import { Tema } from '../../componentes/Tema'
import { copiar } from '../../util/copiar'
import { semHttps } from '../../util/texto'
import { Dados } from '../../gestao/Dados'
import { useTituloDoPainel } from '../useTituloDoPainel'

/** Imita o perfil do Instagram: por isso as cores e a letra são as de lá, não as da loja. */
function ExemploDePerfil({ link }: { link: LinkPainel }) {
  const fotos = [0, 1, 2].map((posicao) => link.fotos[posicao] ?? null)
  return (
    <div aria-hidden="true">
      <Tema
        visual={link.visual}
        className="grid max-w-[390px] gap-3 overflow-hidden rounded-caixa border border-[#ddd] bg-[#fff]! p-[22px] font-[system-ui,sans-serif] text-[15px]/[1.45] text-[#222]! wrap-anywhere"
      >
        <div className="flex items-center gap-[18px]">
          <Logo nome={link.nome} logoId={link.visual.logoId} tamanho="perfil" />
          <div>
            <b>{link.nome}</b>
            {link.cidade && <p>{link.cidade}</p>}
          </div>
        </div>
        <div>
          <p>{link.frase}</p>
          <p className="font-semibold text-[#24508c]">{semHttps(link.endereco)}</p>
        </div>
        <div className="-mx-[22px] mt-1 -mb-[22px] grid grid-cols-3 gap-[3px]">
          {fotos.map((id, posicao) => (
            <Foto key={posicao} id={id} alt="" tamanho="pequena" className="aspect-square" />
          ))}
        </div>
      </Tema>
    </div>
  )
}

function Conteudo({ link }: { link: LinkPainel }) {
  return (
    <div className={duas}>
      <div className="grid gap-5">
        <div className="grid gap-3.5 rounded-loja bg-faixa p-[18px]">
          <p className="text-apoio text-suave">Este é o endereço da sua loja</p>
          <p className="text-[clamp(18px,3cqi,23px)] font-semibold wrap-anywhere">
            {semHttps(link.endereco)}
          </p>
          <div className="flex flex-wrap gap-3">
            <Botao
              icone={Copy}
              onClick={() =>
                void copiar(link.endereco).then((copiou) => avisarCopia(copiou, 'Link copiado'))
              }
            >
              Copiar link
            </Botao>
            <a
              href={link.endereco}
              target="_blank"
              rel="noreferrer"
              className={estiloDoBotao('contorno')}
            >
              Ver como cliente
            </a>
          </div>
        </div>
        <h2 className="text-h3">Como pôr no Instagram</h2>
        <ol className="grid list-decimal gap-1.5 pl-[22px]">
          <li>Toque em Copiar link.</li>
          <li>No Instagram, abra seu perfil e toque em Editar perfil.</li>
          <li>Em Links, cole o endereço e salve.</li>
        </ol>
        <p className="text-apoio text-suave">
          O link é só a vitrine. Seu login e sua senha nunca vão para o Instagram.
        </p>
      </div>
      <div className="grid gap-2.5">
        <p className="text-apoio text-suave">Exemplo de como fica no perfil</p>
        <ExemploDePerfil link={link} />
      </div>
    </div>
  )
}

export function MeuLink() {
  useTituloDoPainel('Meu link')
  const consulta = useQuery({ queryKey: chaves.link, queryFn: buscarLink })
  return (
    <>
      <h1>Meu link</h1>
      <Dados
        consulta={consulta}
        esqueleto={
          <div className={duas}>
            <Esqueleto className="h-[170px]" />
            <Esqueleto className="h-[300px]" />
          </div>
        }
      >
        {(link) => <Conteudo link={link} />}
      </Dados>
    </>
  )
}
