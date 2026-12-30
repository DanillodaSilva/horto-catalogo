import { Flower2 } from 'lucide-react'
import { useState } from 'react'
import { larguras, urlFoto } from '../../api/foto'
import { classes } from '../../componentes/estilos'

/** Foto que preenche o quadro de quem a contém. Sem foto, ou se não abrir, o desenho de flor. */
export function FotoDaLoja({
  id,
  alt = '',
  sizes,
  prioridade = false,
  className,
  tamanhoDaFlor = 72,
}: {
  id: string | null
  /** Vazio quando o nome já está escrito ao lado. */
  alt?: string
  /** Largura ocupada na tela, para o navegador escolher entre 480, 800 e 1200. */
  sizes: string
  /** Só na primeira tela: baixa já. O resto espera chegar perto. */
  prioridade?: boolean
  className?: string
  tamanhoDaFlor?: number
}) {
  const [quebrada, setQuebrada] = useState<string | null>(null)
  if (!id || id === quebrada) {
    return (
      <span className={classes('sem-foto', className)}>
        <Flower2 size={tamanhoDaFlor} strokeWidth={1.4} aria-hidden="true" />
      </span>
    )
  }
  return (
    <img
      className={classes('foto-cheia', className)}
      src={urlFoto(id, 'pequena')}
      srcSet={larguras(id)}
      sizes={sizes}
      alt={alt}
      width={480}
      height={600}
      loading={prioridade ? undefined : 'lazy'}
      fetchPriority={prioridade ? 'high' : undefined}
      decoding="async"
      onError={() => setQuebrada(id)}
    />
  )
}

/** Foto da primeira tela. Sem ela, fica a cor de abertura com a flor apagada. */
// 66vw no celular: numa tela muito densa, 100vw faria baixar a de 1200 sem ganho visível.
export function Capa({ id, sizes = '(max-width: 600px) 66vw, 100vw', className }: { id: string | null; sizes?: string; className?: string }) {
  return (
    <span className={classes('capa', className)} data-capa="">
      <FotoDaLoja id={id} sizes={sizes} prioridade tamanhoDaFlor={160} />
    </span>
  )
}
