import { Toaster } from 'sonner'

/** Uma vez por parte, fora das rotas. Quem mostra é avisar(). */
export function Avisos() {
  return (
    <Toaster
      position="bottom-center"
      offset={88}
      mobileOffset={88}
      visibleToasts={1}
      containerAriaLabel="Avisos"
      toastOptions={{
        unstyled: true,
        // O aviso trocado por outro some na hora, sem ficar repetido enquanto sai.
        className: 'flex w-full justify-center not-first:data-[removed=true]:hidden',
      }}
    />
  )
}
