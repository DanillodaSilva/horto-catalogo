/** Faixa de três números. Com a letra muito aumentada, o que não cabe desce de linha. */
export function Numeros({ itens }: { itens: readonly { valor: string | number; rotulo: string }[] }) {
  return (
    <dl className="my-[18px] flex flex-wrap gap-x-2 gap-y-3 rounded-loja bg-faixa px-2 py-[18px] text-center">
      {itens.map(({ valor, rotulo }) => (
        <div key={rotulo} className="flex min-w-min flex-1 flex-col-reverse justify-end">
          <dt className="text-mini">{rotulo}</dt>
          <dd className="text-[clamp(20px,4cqi,28px)] font-bold tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}
