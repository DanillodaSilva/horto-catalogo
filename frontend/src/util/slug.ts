import { normalizar } from './texto'

const RESERVADOS = new Set([
  'admin',
  'painel',
  'www',
  'api',
  'app',
  'midia',
  'mail',
  'ftp',
  'static',
  'cdn',
  'suporte',
  'status',
  'teste',
  'dev',
])

/** "Horto das Acácias" vira "hortodasacacias". Serve também para limpar enquanto se digita. */
export function sugerirSlug(nome: string) {
  return normalizar(nome)
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 40)
}

/** Mensagem do campo, ou null. "Em uso" quem diz é o servidor. */
export function erroDoSlug(slug: string): string | null {
  if (slug.length < 3) return 'Use pelo menos 3 letras ou números.'
  if (RESERVADOS.has(slug)) return 'Este endereço é reservado pelo sistema. Escolha outro.'
  return null
}
