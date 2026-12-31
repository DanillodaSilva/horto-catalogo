import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin, ProxyOptions } from 'vite'
import { defineConfig } from 'vitest/config'

// O Host original precisa chegar ao backend: é ele que escolhe o horto.
// scripts/iniciar.ps1 -Faixa troca as duas portas por variável de ambiente.
const portaSite = Number(process.env.HORTO_PORTA_SITE ?? 5181)
const portaApi = Number(process.env.HORTO_PORTA_API ?? 8091)
const backend: ProxyOptions = { target: `http://127.0.0.1:${portaApi}`, changeOrigin: false }

// No celular, /_dev/{admin|painel|slug} grava o cookie dev_host. O proxy o copia para o
// cabeçalho porque <img> não consegue mandar cabeçalho próprio.
const backendComDevHost: ProxyOptions = {
  ...backend,
  configure: (proxy) => {
    proxy.on('proxyReq', (saida, entrada) => {
      const escolha = /(?:^|;\s*)dev_host=([a-z0-9]{3,40})(?:;|$)/.exec(entrada.headers.cookie ?? '')
      if (escolha?.[1]) saida.setHeader('X-Dev-Host', escolha[1])
    })
  },
}

/**
 * Toda parte usa o React e a Nunito: descem junto com o HTML, sem esperar main.tsx ou o CSS pedir.
 * Sem a letra pronta, o primeiro desenho procura uma do sistema e atrasa a primeira tela.
 */
const adiantarOComum: Plugin = {
  name: 'adiantar-o-comum',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_, { bundle }) {
      const pedacos = Object.values(bundle ?? {}).filter((saida) => saida.type === 'chunk')
      const montar = pedacos.find(({ facadeModuleId }) => facadeModuleId?.endsWith('/config/montar.tsx'))
      if (!montar) throw new Error('config/montar.tsx não virou um arquivo separado.')
      const letras = Object.keys(bundle ?? {}).filter((nome) =>
        /\/nunito-latin-\d+-normal-[\w-]+\.woff2$/.test(nome),
      )
      if (letras.length !== 3) throw new Error('A Nunito mudou de nome ou de pesos.')
      return [
        ...[montar.fileName, ...montar.imports].map((arquivo) => ({
          tag: 'link',
          attrs: { rel: 'modulepreload', crossorigin: true, href: `/${arquivo}` },
          injectTo: 'head' as const,
        })),
        ...letras.map((arquivo) => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true, href: `/${arquivo}` },
          injectTo: 'head' as const,
        })),
      ]
    },
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), adiantarOComum],
  server: {
    // scripts/iniciar.ps1 -Celular troca por 0.0.0.0. Endereço por IP o Vite já aceita.
    host: '127.0.0.1',
    port: portaSite,
    strictPort: true,
    allowedHosts: ['.localhost'],
    proxy: {
      '/api': backendComDevHost,
      '/midia': backendComDevHost,
      '/robots.txt': backend,
      '/sitemap.xml': backend,
    },
  },
  build: {
    // Usado por peso.mjs.
    manifest: true,
    // A CSP bloqueia fonte em data:.
    assetsInlineLimit: 0,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './vitest.setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
    maxWorkers: 2,
  },
})
