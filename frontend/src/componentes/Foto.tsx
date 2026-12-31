import { Flower2 } from 'lucide-react'
import { useState } from 'react'
import { larguras, urlFoto } from '../api/foto'
import { classes } from './estilos'
import { Icone } from './Icone'

interface Props {
  id: string | null
  /** Nome do produto. */
  alt: string
  /** `grande` escolhe entre 480, 800 e 1.200, conforme `sizes`. */
  tamanho: 'pequena' | 'grande'
  /** Só com `grande`: largura ocupada na tela, para o navegador escolher o arquivo. */
  sizes?: string
  /** Primeira linha da tela: carrega já. O resto espera chegar perto. */
  prioridade?: boolean
  /** Produto em falta. */
  apagada?: boolean
  /** Proporção e cantos do quadro: "aspect-9/10". */
  className?: string
}

/** Sem foto, ou se ela não abrir, mostra a flor no mesmo quadro. */
export function Foto({ id, alt, tamanho, sizes, prioridade, apagada, className }: Props) {
  const [quebrada, setQuebrada] = useState<string | null>(null)
  return (
    <div className={classes('grid place-items-center overflow-hidden bg-faixa', className)}>
      {id && id !== quebrada ? (
        <img
          loading={prioridade ? undefined : 'lazy'}
          fetchPriority={prioridade && tamanho === 'grande' ? 'high' : undefined}
          decoding="async"
          sizes={tamanho === 'grande' ? sizes : undefined}
          srcSet={
            tamanho === 'grande'
              ? larguras(id)
              : undefined
          }
          src={urlFoto(id, tamanho)}
          alt={alt}
          width={480}
          height={480}
          className={classes('size-full object-cover', apagada && 'opacity-55 grayscale')}
          onError={() => setQuebrada(id)}
        />
      ) : (
        <Icone de={Flower2} tamanho={38} className="text-preco" />
      )}
    </div>
  )
}
