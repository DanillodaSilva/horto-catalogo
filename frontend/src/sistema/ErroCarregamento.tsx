import { Component, type ReactNode } from 'react'
import { ErroTela } from '../componentes/Vazio'
import { TelaCentral } from './TelaCentral'

/** A parte (loja, painel ou admin) não baixou, ou quebrou ao desenhar. */
export function ErroCarregamento({ titulo }: { titulo?: string }) {
  return (
    <TelaCentral>
      <ErroTela principal titulo={titulo} aoTentar={() => location.reload()} />
    </TelaCentral>
  )
}

export class LimiteDeErro extends Component<
  { titulo?: string; children: ReactNode },
  { quebrou: boolean }
> {
  override state = { quebrou: false }

  static getDerivedStateFromError() {
    return { quebrou: true }
  }

  override render() {
    return this.state.quebrou ? (
      <ErroCarregamento titulo={this.props.titulo} />
    ) : (
      this.props.children
    )
  }
}
