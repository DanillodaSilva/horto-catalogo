/** Faixa de três números. */
export function Numeros({ itens }: { itens: readonly { valor: string | number; rotulo: string }[] }) {
  return (
    <dl className="my-[18px] grid grid-cols-[repeat(3,minmax(min-content,1fr))] gap-x-2 rounded-loja bg-faixa px-2 py-[18px] text-center">
      {itens.map(({ valor, rotulo }) => (
        <div key={rotulo} className="flex flex-col-reverse justify-end">
          <dt className="text-mini">{rotulo}</dt>
          <dd className="text-[clamp(20px,4cqi,28px)] font-bold">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}
