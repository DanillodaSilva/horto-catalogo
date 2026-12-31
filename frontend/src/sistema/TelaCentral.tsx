import type { ReactNode } from 'react'

/** Página inteira com o conteúdo no centro, sem topo nem rodapé. */
export function TelaCentral({ children }: { children: ReactNode }) {
  return (
    <main className="px-margem grid min-h-dvh place-items-center py-12">
      <div className="grid w-full max-w-acesso justify-items-center gap-3.5 text-center">
        {children}
      </div>
    </main>
  )
}
