type Area = 'local' | 'aba'

/** O que não coube ou não pôde ser gravado vale enquanto a página estiver aberta. */
const memoria = new Map<string, string | null>()

/** O navegador já separa por endereço. Com /_dev, todas as lojas dividem o mesmo: separa pelo alvo. */
export function comAlvo(chave: string) {
  if (!import.meta.env.DEV) return chave
  const alvo = /(?:^|;\s*)dev_host=([a-z0-9]{3,40})(?:;|$)/.exec(document.cookie)?.[1]
  return alvo ? `${chave}:${alvo}` : chave
}

function onde(area: Area) {
  return area === 'local' ? localStorage : sessionStorage
}

/** Sem armazenamento (navegação privada, espaço cheio), a falha vira memória, nunca erro. */
export function ler(area: Area, chave: string): string | null {
  const nome = comAlvo(chave)
  const lembrado = memoria.get(`${area}:${nome}`)
  if (lembrado !== undefined) return lembrado
  try {
    return onde(area).getItem(nome)
  } catch {
    return null
  }
}

/** Devolve se ficou mesmo no aparelho. */
export function gravar(area: Area, chave: string, valor: string): boolean {
  const nome = comAlvo(chave)
  try {
    onde(area).setItem(nome, valor)
    memoria.delete(`${area}:${nome}`)
    return true
  } catch {
    memoria.set(`${area}:${nome}`, valor)
    return false
  }
}

export function apagar(area: Area, chave: string): void {
  const nome = comAlvo(chave)
  try {
    onde(area).removeItem(nome)
    memoria.delete(`${area}:${nome}`)
  } catch {
    memoria.set(`${area}:${nome}`, null)
  }
}
