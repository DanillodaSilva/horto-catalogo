/**
 * No Vite a página vem sem ícone e o navegador pediria /favicon.ico, que não existe.
 * Em produção quem escreve o ícone de cada horto é o servidor.
 */
export function porIconeNeutro() {
  if (document.querySelector('link[rel~="icon"]')) return
  const icone = document.createElement('link')
  icone.rel = 'icon'
  icone.href = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#c3d8ae"/></svg>')}`
  document.head.append(icone)
}
