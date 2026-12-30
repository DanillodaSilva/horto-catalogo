import { useState } from 'react'
import type { HortoDetalhe, Visual } from '../api/tipos'
import { Chips } from '../componentes/Chips'
import { estiloDoBotao } from '../componentes/estilos'
import { PreviaDaLoja } from '../loja/PreviaDaLoja'
import { PRODUTOS_DE_EXEMPLO } from './exemplos'

const TELAS = [
  { valor: 'CELULAR', rotulo: 'Celular' },
  { valor: 'COMPUTADOR', rotulo: 'Computador' },
] as const

/** A loja de verdade com o visual que está no formulário. Em telas estreitas, presa no alto. */
export function Previa({ horto, visual }: { horto: HortoDetalhe; visual: Visual }) {
  const [tela, setTela] = useState<(typeof TELAS)[number]['valor']>('CELULAR')
  const { nome, cidade, whatsapp, diasSemana, produtosPrevia, endereco } = horto
  const temProdutos = produtosPrevia.length > 0
  const celular = tela === 'CELULAR'
  return (
    <section aria-label="Prévia da loja" className="g-previa">
      <div className="mb-3 flex items-center justify-between gap-3">
        <Chips rotulo="Tamanho da prévia" opcoes={TELAS} valor={tela} aoMudar={setTela} />
        <a href={endereco} target="_blank" rel="noreferrer" className={estiloDoBotao('texto')}>
          Ver a loja
        </a>
      </div>
      <div className={celular ? 'g-tela g-tela-celular' : 'g-tela'}>
        <PreviaDaLoja
          key={tela}
          largura={celular ? 390 : 1280}
          altura={celular ? 740 : 800}
          loja={{
            nome,
            cidade,
            whatsapp,
            diasSemana,
            visual,
            produtos: temProdutos ? produtosPrevia : PRODUTOS_DE_EXEMPLO,
            // A administração não recebe a oferta de assinatura da loja.
            clube: null,
          }}
        />
      </div>
      {!temProdutos && (
        <p className="mt-2.5 text-center text-apoio text-suave max-[1100px]:sr-only">
          Com produtos de exemplo
        </p>
      )}
    </section>
  )
}
