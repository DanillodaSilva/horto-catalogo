import type { ReactNode } from 'react'

/** Presa embaixo, só no celular. Fica fora do contêiner da página. */
export function BarraFixa({ children }: { children: ReactNode }) {
  return (
    <div className="px-margem pb-segura fixed inset-x-0 bottom-0 z-5 grid border-t border-linha bg-papel pt-2.5 md:hidden">
      {children}
    </div>
  )
}
