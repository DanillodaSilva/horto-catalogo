/** A senha, que se seleciona inteira com um toque. */
export function SenhaProvisoria({ senha, aoCopiar }: { senha: string; aoCopiar: () => void }) {
  return (
    <div>
      <p className="text-apoio text-suave">Senha provisória</p>
      <p
        className="font-mono text-[20px] font-bold select-all wrap-anywhere"
        translate="no"
        onCopy={aoCopiar}
      >
        {senha}
      </p>
      <p className="mt-1 text-apoio text-suave">
        Ela aparece só agora. No primeiro acesso, o horto troca por uma dele.
      </p>
    </div>
  )
}
