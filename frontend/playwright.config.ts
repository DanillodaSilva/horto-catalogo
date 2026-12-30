import { defineConfig, devices } from '@playwright/test'

// O ambiente precisa estar no ar (scripts/iniciar.ps1). No PC usa o Chrome instalado.
const navegador = process.env.CI ? {} : { channel: 'chrome' }

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://flordeexemplo.localhost:5181',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    // O trace guarda tudo que foi digitado, senhas inclusive.
    trace: 'off',
    actionTimeout: 15_000,
  },
  projects: [
    {
      name: 'computador',
      use: { ...devices['Desktop Chrome'], ...navegador, viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'celular',
      use: { ...devices['Pixel 7'], ...navegador, viewport: { width: 390, height: 844 } },
    },
  ],
})
