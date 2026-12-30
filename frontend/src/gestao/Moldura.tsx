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
  children,
}: {
  nome: string
  rotulo: string
  itens: readonly ItemDoMenu[]
  sairSoNaColuna?: boolean
  children: ReactNode
}) {
  const { pathname } = useLocation()
  const { saindo, sair } = useSair()
  return (
    <>
      <PularParaConteudo />
      <div className="g-quadro">
        <header className="g-menu">
          <p className="g-nome">{nome}</p>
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
        </header>
        <div>
          <SemInternet>Sem internet. Confira a conexão.</SemInternet>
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
