import '@fontsource/nunito/latin-400.css'
import '@fontsource/nunito/latin-600.css'
import '@fontsource/nunito/latin-700.css'
import type { ComponentType } from 'react'
import { larguras } from './api/foto'
import { adiantarLoja } from './api/publico'
import type { Contexto } from './api/tipos'
import { descobrirContexto } from './config/contexto'
import { porIconeNeutro } from './config/dev/icone'
import { recarregarSeFaltarArquivo } from './config/recarregar'
import './estilos/index.css'
import { primeiraFoto } from './loja/comum/primeiraFoto'
import { EM_PE, folhasDaTela } from './loja/estilos/mata/arquivosDasFolhas'
import { REGISTRO } from './loja/estilos/registro'
import { esperarLetra } from './tema/letras'
import { aplicarTemaNeutro } from './tema/neutro'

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

/** A letra da gestão. Sem ela, os títulos ficam em Georgia: a falha não interrompe nada. */
function carregarLetraDaGestao() {
  import('@fontsource/gilda-display/latin-400.css').catch(() => undefined)
}

/** Enquanto o código da loja desce, os dados já chegam e a foto da primeira tela, a letra e o estilo começam a descer. */
async function adiantar() {
  const loja = await adiantarLoja()
  const { modelo, letra } = loja.visual
  // Falha aqui não interrompe: a loja pede os mesmos arquivos e sabe o que mostrar.
  REGISTRO[modelo]().catch(() => undefined)
  esperarLetra(letra).catch(() => undefined)
  if (!/^\/(lista|p\/\d+)?$/.test(location.pathname)) return
  if (modelo === 'MATA') for (const href of folhasDaTela(matchMedia(EM_PE).matches)) adiantarImagem({ href })
  const { id, sizes } = primeiraFoto(loja)
  if (id) adiantarImagem({ imageSizes: sizes, imageSrcset: larguras(id) })
}

function adiantarImagem(origem: Partial<HTMLLinkElement>) {
  const link = document.createElement('link')
  Object.assign(link, { rel: 'preload', as: 'image', fetchPriority: 'high' }, origem)
  document.head.append(link)
}

/** Sem o React, porque foi ele que não desceu. */
function mostrarErroSimples(alvo: HTMLElement) {
  const texto = document.createElement('p')
  texto.setAttribute('role', 'alert')
  texto.textContent = 'Não deu para abrir a página. Confira a internet e recarregue.'
  texto.style.cssText = 'padding: 48px 20px; text-align: center'
  alvo.replaceChildren(texto)
}

async function abrir(alvo: HTMLElement) {
  recarregarSeFaltarArquivo()
  if (import.meta.env.DEV) porIconeNeutro()

  const contexto = descobrirContexto()
  const pecas = import('./config/montar')
  if (import.meta.env.DEV && /^\/_dev(\/|$)/.test(location.pathname)) {
    carregarLetraDaGestao()
    const { default: Dev } = await import('./config/dev/Dev')
    ;(await pecas).montar(alvo, Dev)
    return
  }

  const loja = contexto === 'LOJA'
  // A loja só ganha cor e letra quando os dados chegam. O resto usa as cores da gestão, já no CSS.
  if (loja) {
    aplicarTemaNeutro(document.documentElement)
    adiantar().catch(() => undefined)
  } else {
    carregarLetraDaGestao()
  }

  const tituloDoErro = loja ? 'Não deu para abrir a loja' : undefined
  const parte = partes[contexto]() as Promise<Awaited<Pagina> | undefined>
  // Os dois descem ao mesmo tempo. Vazio quando a página já está recarregando para a versão nova.
  const [montagem, modulo] = await Promise.allSettled([pecas, parte])
  if (montagem.status === 'rejected') mostrarErroSimples(alvo)
  else if (modulo.status === 'rejected') montagem.value.montarErro(alvo, tituloDoErro)
  else if (modulo.value) montagem.value.montar(alvo, modulo.value.default, tituloDoErro)
}

void abrir(elemento)
