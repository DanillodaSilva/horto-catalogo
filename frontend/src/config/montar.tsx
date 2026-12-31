import { type ComponentType, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErroCarregamento, LimiteDeErro } from '../sistema/ErroCarregamento'

/** Fora de main.tsx para o React descer junto com a parte, e não antes dela. */
export function montar(elemento: HTMLElement, Parte: ComponentType, tituloDoErro?: string) {
  createRoot(elemento).render(
    <StrictMode>
      <LimiteDeErro titulo={tituloDoErro}>
        <Parte />
      </LimiteDeErro>
    </StrictMode>,
  )
}

export function montarErro(elemento: HTMLElement, titulo?: string) {
  createRoot(elemento).render(<ErroCarregamento titulo={titulo} />)
}
