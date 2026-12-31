import { useQuery } from '@tanstack/react-query'
import type { LinkPainel } from '../../api/tipos'
import { avisar } from '../../componentes/avisar'
import { Botao } from '../../componentes/Botao'
import { Esqueleto } from '../../componentes/Carregando'
import { estiloDoBotao } from '../../componentes/estilos'
import { Foto } from '../../componentes/Foto'
import { Dados } from '../../gestao/Dados'
import { copiar } from '../../util/copiar'
import { semHttps } from '../../util/texto'
import { consultaDoLink } from '../consultas'
import { useTituloDoPainel } from '../useTituloDoPainel'

/** Imita o perfil do Instagram: por isso as cores são as de lá. */
function ExemploDePerfil({ link: { endereco, nome, fotos } }: { link: LinkPainel }) {
  const mostrado = semHttps(endereco)
  return (
    <div aria-hidden="true" className="g-celular text-[#222] wrap-anywhere">
      <div>
        <div className="grid grid-cols-[78px_minmax(0,1fr)] items-center gap-x-4 gap-y-1 px-5 pb-[18px]">
          <Foto
            id={fotos[0] ?? null}
            alt=""
            tamanho="pequena"
            className="row-span-2 size-[78px] rounded-full"
          />
          <b className="self-end">{mostrado.split('.')[0]}</b>
          <span className="self-start">{nome}</span>
          <span className="col-span-2 mt-2 font-bold text-[#0a4b9c]">{mostrado}</span>
        </div>
        <div className="grid grid-cols-3 gap-0.5">
          {[0, 1, 2, 3, 4, 5].map((posicao) => (
            <Foto
              key={posicao}
              id={fotos[posicao] ?? null}
              alt=""
              tamanho="pequena"
              className="aspect-square"
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function Conteudo({ link }: { link: LinkPainel }) {
  async function copiarLink() {
    if (await copiar(link.endereco)) avisar('Link copiado')
    else avisar('Copie o endereço ao lado', 6000)
  }
  return (
    <>
      <div className="my-[26px] flex flex-wrap items-center gap-2.5 rounded-[22px] bg-faixa py-3.5 pr-3.5 pl-6 text-texto-faixa">
        <p className="flex-[1_1_240px] text-[20px] font-bold wrap-anywhere">
          {semHttps(link.endereco)}
        </p>
        <Botao onClick={() => void copiarLink()}>Copiar link</Botao>
        <a href={link.endereco} target="_blank" rel="noreferrer" className={estiloDoBotao('contorno')}>
          Ver como cliente
        </a>
      </div>
      <p>No Instagram: Editar perfil, Links, Adicionar link externo. Cole e salve.</p>
      <p className="mt-2 text-apoio text-suave">
        O link é só a vitrine. Seu login e sua senha nunca vão para o Instagram.
      </p>
    </>
  )
}

export function MeuLink() {
  useTituloDoPainel('Meu link')
  const consulta = useQuery(consultaDoLink)
  return (
    <div className="g-link">
      <div>
        <h1>Seu link é a sua vitrine</h1>
        <Dados consulta={consulta} esqueleto={<Esqueleto className="mt-[26px] h-[74px] rounded-[22px]" />}>
          {(link) => <Conteudo link={link} />}
        </Dados>
      </div>
      {consulta.data && <ExemploDePerfil link={consulta.data} />}
    </div>
  )
}
