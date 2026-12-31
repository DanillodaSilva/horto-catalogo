import { useState } from 'react'
import { urlFoto } from '../api/foto'
import { classes } from './estilos'

const TAMANHOS = {
  topo: 'size-[42px] text-[20px]',
  cartao: 'size-[62px] border-3 border-papel text-[25px]',
  perfil: 'size-[76px] text-[34px]',
}

/** Imagem ou inicial do nome. Sempre ao lado do nome escrito, por isso é decorativa. */
export function Logo({
  nome,
  logoId,
  tamanho = 'topo',
}: {
  nome: string
  logoId: string | null
  tamanho?: keyof typeof TAMANHOS
}) {
  const [quebrada, setQuebrada] = useState<string | null>(null)
  return (
    <span
      aria-hidden="true"
      className={classes(
        'font-titulo grid flex-none place-items-center overflow-hidden rounded-full bg-botao leading-none text-texto-botao',
        TAMANHOS[tamanho],
      )}
    >
      {logoId && logoId !== quebrada ? (
        <img
          src={urlFoto(logoId, 'logo')}
          alt=""
          width={240}
          height={240}
          className="size-full object-cover"
          onError={() => setQuebrada(logoId)}
        />
      ) : (
        [...nome.trim()][0]?.toUpperCase()
      )}
    </span>
  )
}
