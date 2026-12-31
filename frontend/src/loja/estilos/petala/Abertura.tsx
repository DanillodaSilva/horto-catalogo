/** Seis pétalas gigantes cobrem a tela, com o nome no meio, e se abrem. */
export function Abertura({ nome }: { nome: string }) {
  return (
    <div className="petala-abertura">
      {Array.from({ length: 6 }, (_, indice) => (
        <i key={indice} />
      ))}
      <b data-longo={[...nome].length > 20 || undefined}>{nome}</b>
    </div>
  )
}
