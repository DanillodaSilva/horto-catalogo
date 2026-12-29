import { lazy, Suspense, type SyntheticEvent, useEffect, useState } from 'react'
import { Botao } from '../../componentes/Botao'
import { Campo } from '../../componentes/Campo'
import { TelaCentral } from '../../sistema/TelaCentral'

const Pecas = lazy(() => import('./Pecas'))

function escolher(alvo: string) {
  document.cookie = `dev_host=${alvo}; path=/; samesite=lax`
  location.replace('/')
}

/** Só no desenvolvimento: no celular, aberto por IP, admin.localhost e os outros não existem. */
export default function Dev() {
  const alvo = location.pathname.replace(/^\/_dev\/?/, '').replace(/\/$/, '')
  if (alvo === 'pecas') {
    return (
      <Suspense>
        <Pecas />
      </Suspense>
    )
  }
  if (/^[a-z0-9]{3,40}$/.test(alvo)) return <Abrindo alvo={alvo} />
  return <Escolha erroInicial={alvo ? 'Endereço não encontrado. Confira e tente de novo.' : null} />
}

function Abrindo({ alvo }: { alvo: string }) {
  useEffect(() => escolher(alvo), [alvo])
  return (
    <TelaCentral>
      <p role="status">Abrindo {alvo}</p>
    </TelaCentral>
  )
}

function Escolha({ erroInicial }: { erroInicial: string | null }) {
  const [slug, setSlug] = useState('')
  const [erro, setErro] = useState(erroInicial)

  function enviar(evento: SyntheticEvent) {
    evento.preventDefault()
    if (/^[a-z0-9]{3,40}$/.test(slug)) escolher(slug)
    else setErro('Endereço não encontrado. Confira e tente de novo.')
  }

  return (
    <TelaCentral>
      <h1>Escolher endereço</h1>
      <p className="text-apoio text-suave">Só para desenvolvimento.</p>
      <Botao variante="contorno" onClick={() => escolher('admin')}>
        Administração geral
      </Botao>
      <Botao variante="contorno" onClick={() => escolher('painel')}>
        Painel do horto
      </Botao>
      <form onSubmit={enviar} className="grid w-full gap-3.5 text-left" noValidate>
        <Campo
          rotulo="Endereço da loja"
          placeholder="flordeexemplo"
          autoCapitalize="none"
          value={slug}
          erro={erro}
          onChange={(evento) => {
            setSlug(evento.target.value)
            setErro(null)
          }}
        />
        <Botao type="submit">Abrir loja</Botao>
      </form>
      <Botao
        variante="texto"
        onClick={() => {
          document.cookie = 'dev_host=; path=/; max-age=0'
          location.replace('/_dev')
        }}
      >
        Limpar escolha
      </Botao>
    </TelaCentral>
  )
}
