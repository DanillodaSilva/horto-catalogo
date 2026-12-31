import { createElement } from 'react'
import { toast } from 'sonner'

const PILULA = 'max-w-[92vw] rounded-full bg-texto px-[22px] py-3 text-center font-bold text-papel'

/** Aviso rápido, um de cada vez. Precisa de <Avisos /> na parte. */
export function avisar(texto: string, duracaoMs = 2200) {
  toast.dismiss()
  toast.custom(() => createElement('div', { className: PILULA }, texto), { duration: duracaoMs })
}

/** Resultado de copiar(): `certo` é "Link copiado", "Acesso copiado" ou "Mensagem copiada". */
export function avisarCopia(copiou: boolean, certo: string) {
  if (copiou) avisar(certo)
  else avisar('Não deu para copiar. Segure o texto para selecionar.', 6000)
}
