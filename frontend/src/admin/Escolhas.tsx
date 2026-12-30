import { useEffect, useId } from 'react'
import type { Cores, Letra, Modelo } from '../api/tipos'
import { combinacaoDasCores, COMBINACOES, LISTA_DE_ESTILOS } from '../tema/estilos'
import { carregarLetra, LETRAS } from '../tema/letras'
import { LOJA_DE_EXEMPLO } from './exemplos'
import { Vitrine } from './Vitrine'

export function EscolhaDeEstilo({
  valor,
  aoMudar,
}: {
  valor: Modelo
  aoMudar: (modelo: Modelo) => void
}) {
  const grupo = useId()
  return (
    <fieldset>
      <legend className="mb-2 font-bold">Estilo</legend>
      <div className="g-estilos">
        {LISTA_DE_ESTILOS.map(({ id, nome, cores, letra, cantos }) => (
          <label key={id}>
            <input type="radio" name={grupo} checked={id === valor} onChange={() => aoMudar(id)} />
            <Vitrine
              nome={LOJA_DE_EXEMPLO[id].nome}
              visual={{ modelo: id, cores, letra, cantos, capaId: null, frase: LOJA_DE_EXEMPLO[id].frase }}
              className="aspect-4/3"
            />
            <span>{nome}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Com uma cor mexida à mão, nenhuma fica marcada. */
export function EscolhaDeCores({
  valor,
  aoMudar,
}: {
  valor: Cores
  aoMudar: (cores: Cores) => void
}) {
  const atual = combinacaoDasCores(valor)
  return (
    <div role="group" aria-label="Combinações de cor" className="g-combinacoes">
      {COMBINACOES.map(({ nome, cores }) => (
        <button
          key={nome}
          type="button"
          aria-label={nome}
          title={nome}
          aria-pressed={nome === atual?.nome}
          style={{ background: `linear-gradient(135deg, ${cores.abertura} 50%, ${cores.botao} 50%)` }}
          onClick={() => aoMudar(cores)}
        />
      ))}
    </div>
  )
}

export function EscolhaDeLetra({
  valor,
  aoMudar,
}: {
  valor: Letra
  aoMudar: (letra: Letra) => void
}) {
  const grupo = useId()
  useEffect(() => {
    for (const letra of Object.keys(LETRAS) as Letra[]) void carregarLetra(letra)
  }, [])
  return (
    <fieldset>
      <legend className="mb-2 font-bold">Letra</legend>
      <div className="g-letras">
        {(Object.entries(LETRAS) as [Letra, (typeof LETRAS)[Letra]][]).map(([letra, { nome, pesos }]) => (
          <label key={letra} style={{ fontFamily: `"${nome}", Georgia, serif`, fontWeight: pesos[0] }}>
            <input type="radio" name={grupo} checked={letra === valor} onChange={() => aoMudar(letra)} />
            {nome}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
