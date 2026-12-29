import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { config } from 'zod'
import './estilos/index.css'

// O Zod testaria new Function, que a CSP bloqueia.
config({ jitless: true })

type Parte = 'admin' | 'painel' | 'loja' | 'neutro'

/**
 * Só no desenvolvimento: o celular não resolve *.localhost, então /_dev/{admin|painel|slug}
 * grava a escolha no cookie dev_host, que o proxy do Vite copia para X-Dev-Host.
 */
function escolhaDoCelular(): string | undefined {
  if (!import.meta.env.DEV) return undefined
  const escolha = /^\/_dev\/([a-z0-9]{3,40})\/?$/.exec(location.pathname)?.[1]
  if (escolha) {
    document.cookie = `dev_host=${escolha}; path=/; samesite=lax`
    history.replaceState(null, '', '/')
  }
  return /(?:^|; )dev_host=([a-z0-9]{3,40})(?:;|$)/.exec(document.cookie)?.[1]
}

// Provisório, só para provar os endereços: a regra completa está em docs/contratos.md, 5.4.
function descobrirParte(): Parte {
  const { hostname } = location
  const nome = escolhaDoCelular() ?? (/^[\d.]+$/.test(hostname) ? 'www' : hostname.split('.')[0])
  if (nome === 'admin' || nome === 'painel') return nome
  return nome === 'localhost' || nome === 'www' ? 'neutro' : 'loja'
}

const raiz = document.getElementById('root')
if (!raiz) throw new Error('Elemento #root não encontrado')

createRoot(raiz).render(
  <StrictMode>
    <main className="bg-fundo text-texto">
      <h1>{descobrirParte()}</h1>
    </main>
  </StrictMode>,
)
