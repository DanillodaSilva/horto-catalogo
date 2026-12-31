import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// O jsdom não abre janela modal nem popover: aqui, só o que as telas dependem de verdade.
const dialogo = HTMLDialogElement.prototype
const quemAbriu = new WeakMap<HTMLDialogElement, Element | null>()
if (!('showModal' in dialogo) || !dialogo.showModal) {
  dialogo.showModal = function showModal() {
    quemAbriu.set(this, this.ownerDocument.activeElement)
    this.setAttribute('open', '')
  }
  dialogo.close = function close() {
    if (!this.hasAttribute('open')) return
    this.removeAttribute('open')
    const antes = quemAbriu.get(this)
    if (antes instanceof HTMLElement && antes.isConnected) antes.focus()
    // No navegador, o aviso também chega depois.
    queueMicrotask(() => this.dispatchEvent(new Event('close')))
  }
}
const elemento = HTMLElement.prototype
if (!elemento.showPopover) {
  elemento.showPopover = () => undefined
  elemento.hidePopover = () => undefined
}

afterEach(cleanup)
