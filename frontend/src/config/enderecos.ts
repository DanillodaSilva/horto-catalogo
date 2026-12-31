/** DOMINIO_BASE, com a porta em desenvolvimento. Vale no painel, no admin e na página neutra. */
export function dominioBase() {
  return location.host.replace(/^(admin|painel|www)\./, '')
}

/** "flordeexemplo.localhost:5181": como o endereço incluso aparece na tela. */
export function enderecoIncluso(slug: string) {
  return `${slug}.${dominioBase()}`
}

export function linkDoPainel() {
  // No celular, por IP, "painel." não existe: a escolha é pelo cookie de desenvolvimento.
  if (import.meta.env.DEV && /^[\d.]+$/.test(location.hostname)) return '/_dev/painel'
  return `${location.protocol}//painel.${dominioBase()}`
}
