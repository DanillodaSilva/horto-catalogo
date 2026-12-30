import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin, ProxyOptions } from 'vite'
import { defineConfig } from 'vitest/config'

// O Host original precisa chegar ao backend: é ele que escolhe o horto.
const backend: ProxyOptions = { target: 'http://127.0.0.1:8091', changeOrigin: false }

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

/** Toda parte usa o React: ele desce junto com o HTML, sem esperar main.tsx pedir. */
const adiantarReact: Plugin = {
  name: 'adiantar-react',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_, { bundle }) {
      const pedacos = Object.values(bundle ?? {}).filter((saida) => saida.type === 'chunk')
      const montar = pedacos.find(({ facadeModuleId }) => facadeModuleId?.endsWith('/config/montar.tsx'))
      if (!montar) throw new Error('config/montar.tsx não virou um arquivo separado.')
      return [montar.fileName, ...montar.imports].map((arquivo) => ({
        tag: 'link',
        attrs: { rel: 'modulepreload', crossorigin: true, href: `/${arquivo}` },
        injectTo: 'head' as const,
      }))
    },
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), adiantarReact],
  server: {
    // scripts/iniciar.ps1 -Celular troca por 0.0.0.0. Endereço por IP o Vite já aceita.
    host: '127.0.0.1',
    port: 5181,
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
