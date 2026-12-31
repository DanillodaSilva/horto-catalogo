import { type ReactNode, useState, useSyncExternalStore } from 'react'
import { Botao } from '../../componentes/Botao'
import { Chave } from '../../componentes/Chave'
import { avisoDoComputador, somDoAviso } from './preferencias'
import { temNotificacao } from './sistema'
import type { Som } from './som'

function Ajuste({ id, rotulo, children }: { id: string; rotulo: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3">
      <label htmlFor={id} className="flex min-h-11 flex-1 items-center font-semibold">
        {rotulo}
      </label>
      {children}
    </div>
  )
}

function AjusteDoSom({ som }: { som: Som }) {
  const estado = useSyncExternalStore(som.acompanhar, som.estado)
  const [ligado, setLigado] = useState(somDoAviso.ligada)
  if (estado === 'sem-suporte') return null
  if (ligado && estado === 'espera') {
    return (
      <Botao variante="texto" className="min-h-12 justify-self-start" onClick={() => void som.provar()}>
        Toque para ativar o som
      </Botao>
    )
  }
  return (
    <Ajuste id="som-do-aviso" rotulo="Som de pedido novo">
      <Chave
        id="som-do-aviso"
        ligada={ligado}
        aoMudar={(ligar) => {
          somDoAviso.mudar(ligar)
          setLigado(ligar)
          if (ligar) void som.provar()
        }}
      />
    </Ajuste>
  )
}

function AjusteDoComputador() {
  const [permissao, setPermissao] = useState(() => Notification.permission)
  const [ligado, setLigado] = useState(avisoDoComputador.ligada)
  const [perguntando, setPerguntando] = useState(false)

  async function pedir() {
    setPerguntando(true)
    try {
      setPermissao(await Notification.requestPermission())
    } finally {
      setPerguntando(false)
    }
  }

  if (permissao === 'denied') {
    return (
      <p className="py-2 text-apoio">
        O navegador bloqueou os avisos. Para liberar, toque no ícone ao lado do endereço do site e
        permita as notificações.
      </p>
    )
  }
  if (permissao === 'default') {
    return (
      <Botao
        variante="contorno"
        ocupado={perguntando}
        textoOcupado="Aguardando"
        onClick={() => void pedir()}
      >
        Avisar neste computador
      </Botao>
    )
  }
  return (
    <Ajuste id="aviso-do-computador" rotulo="Avisar neste computador">
      <Chave
        id="aviso-do-computador"
        ligada={ligado}
        aoMudar={(ligar) => {
          avisoDoComputador.mudar(ligar)
          setLigado(ligar)
        }}
      />
    </Ajuste>
  )
}

/** No pé do balão. Valem neste aparelho. */
export function Ajustes({ som }: { som: Som }) {
  return (
    <>
      <AjusteDoSom som={som} />
      {temNotificacao() && <AjusteDoComputador />}
    </>
  )
}
