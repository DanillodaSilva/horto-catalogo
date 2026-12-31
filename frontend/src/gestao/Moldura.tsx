import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { classes } from '../componentes/estilos'
import { PularParaConteudo } from '../componentes/PularParaConteudo'
import { SemInternet } from '../componentes/SemInternet'
import { useSair } from './useSair'

export interface ItemDoMenu {
  para: string
  nome: string
  ativo: (rota: string) => boolean
  /** `legenda` só para o leitor de tela: "esperando resposta". */
  contador?: { valor: number; legenda: string }
}

/** Menu ao lado; até 820 px, embaixo. `sairSoNaColuna`: no celular, "Sair" fica em outra tela. */
export function Moldura({
  nome,
  rotulo,
  itens,
  sairSoNaColuna = false,
  sino,
  faixa,
  children,
}: {
  nome: string
  rotulo: string
  itens: readonly ItemDoMenu[]
  sairSoNaColuna?: boolean
  /** Só no painel: abaixo do nome do horto e, até 820 px, ao lado dele, em uma barra no alto. */
  sino?: ReactNode
  /** Aviso no alto do conteúdo, no lugar do "Sem internet". */
  faixa?: ReactNode
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const { saindo, sair } = useSair()
  const titulo = <p className="g-nome">{nome}</p>
  const menu = (
    <>
      <nav aria-label={rotulo}>
        <ul>
          {itens.map(({ para, nome: texto, ativo, contador }) => (
            <li key={para}>
              <Link to={para} className="g-item" aria-current={ativo(pathname) ? 'page' : undefined}>
                {texto}{' '}
                {!!contador?.valor && (
                  <span className="g-contador">
                    {contador.valor > 99 ? '99+' : contador.valor}
                    {' '}
                    <span className="sr-only">{contador.legenda}</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className={classes('g-sair', sairSoNaColuna && 'g-so-na-coluna')}>
        <button type="button" className="g-item" aria-busy={saindo || undefined} onClick={sair}>
          {saindo ? 'Saindo' : 'Sair'}
        </button>
      </div>
    </>
  )
  return (
    <>
      <PularParaConteudo />
      <div className="g-quadro">
        {sino ? (
          <header className="g-coluna">
            <div className="g-barra">
              {titulo}
              {sino}
            </div>
            <div className="g-menu">{menu}</div>
          </header>
        ) : (
          <header className="g-menu">
            {titulo}
            {menu}
          </header>
        )}
        <div>
          <SemInternet>Sem internet. Confira a conexão.</SemInternet>
          {faixa}
          <main id="conteudo" className="g-conteudo">
            <div key={pathname} className="g-entra">
              {children}
            </div>
          </main>
        </div>
      </div>
    </>
  )
}
