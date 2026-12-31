import '@fontsource/nunito/latin-400.css'
import '@fontsource/nunito/latin-600.css'
import '@fontsource/nunito/latin-700.css'
import { type ComponentType, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Contexto } from './api/tipos'
import { descobrirContexto } from './config/contexto'
import { porIconeNeutro } from './config/dev/icone'
import { recarregarSeFaltarArquivo } from './config/recarregar'
import './estilos/index.css'
import { ErroCarregamento, LimiteDeErro } from './sistema/ErroCarregamento'
import { carregarLetra } from './tema/letras'
import { aplicarTemaNeutro } from './tema/tema'

type Pagina = Promise<{ default: ComponentType }>

// Cada parte é um pedaço separado: quem abre a loja não baixa o painel nem o admin.
const partes: Record<Contexto, () => Pagina> = {
  LOJA: () => import('./loja/index'),
  PAINEL: () => import('./painel/index'),
  ADMIN: () => import('./admin/index'),
  PAUSADA: () => import('./sistema/Pausada'),
  NEUTRO: () => import('./sistema/Neutra'),
  DESCONHECIDO: () => import('./sistema/NaoEncontrada'),
}

const elemento = document.getElementById('root')
if (!elemento) throw new Error('Elemento #root não encontrado')
const raiz = createRoot(elemento)

async function abrir() {
  recarregarSeFaltarArquivo()
  if (import.meta.env.DEV) porIconeNeutro()

  if (import.meta.env.DEV && /^\/_dev(\/|$)/.test(location.pathname)) {
    carregarLetra('GILDA')
    const { default: Dev } = await import('./config/dev/Dev')
    raiz.render(<Dev />)
    return
  }

  const contexto = descobrirContexto()
  const loja = contexto === 'LOJA'
  // A loja só ganha cor e letra quando os dados chegam. O resto usa a Jardim, já no CSS.
  if (loja) aplicarTemaNeutro(document.documentElement)
  else carregarLetra('GILDA')

  const tituloDoErro = loja ? 'Não deu para abrir a loja' : undefined
  try {
    const modulo = (await partes[contexto]()) as Awaited<Pagina> | undefined
    // Vazio quando a página já está recarregando para buscar a versão nova.
    if (!modulo) return
    const Parte = modulo.default
    raiz.render(
      <StrictMode>
        <LimiteDeErro titulo={tituloDoErro}>
          <Parte />
        </LimiteDeErro>
      </StrictMode>,
    )
  } catch {
    raiz.render(<ErroCarregamento titulo={tituloDoErro} />)
  }
}

void abrir()
