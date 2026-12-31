import type { PedidoNovo } from '../../api/tipos'
import { avisoDoComputador } from './preferencias'
import { pedidosNovos } from './textos'

/** Sem HTTPS não existe permissão. No Android, a página não pode notificar sem service worker. */
export function temNotificacao() {
  return 'Notification' in window && window.isSecureContext && !/Android/i.test(navigator.userAgent)
}

export function podeNotificar() {
  return temNotificacao() && Notification.permission === 'granted' && avisoDoComputador.ligada()
}

/** Só o resumo do pedido, sem nada de quem comprou. Devolve se o navegador aceitou. */
export function notificar(quantos: number, pedido: PedidoNovo | null, ate: number, aoTocar: () => void) {
  try {
    const aviso = new Notification(pedido ? 'Pedido novo' : pedidosNovos(quantos), {
      body: pedido ? pedido.resumo : 'Toque para abrir o painel.',
      tag: `pedido-${ate}`,
      lang: 'pt-BR',
    })
    aviso.onclick = () => {
      window.focus()
      aviso.close()
      aoTocar()
    }
    return true
  } catch {
    return false
  }
}
