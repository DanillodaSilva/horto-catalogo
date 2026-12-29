import { Flower2 } from 'lucide-react'
import { useState } from 'react'
import { urlFoto } from '../api/foto'
import { classes } from './estilos'
import { Icone } from './Icone'

interface Props {
  id: string | null
  /** Nome do produto. */
  alt: string
  /** `pequena`: grade e linhas. `grande`: página do produto e capa. */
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
              ? `${urlFoto(id, 'pequena')} 480w, ${urlFoto(id, 'grande')} 1200w`
              : undefined
          }
          src={urlFoto(id, tamanho)}
          alt={alt}
          width={480}
          height={480}
          className={classes('size-full object-cover', apagada && 'opacity-45 grayscale-60')}
          onError={() => setQuebrada(id)}
        />
      ) : (
        <Icone de={Flower2} tamanho={38} className="text-preco" />
      )}
    </div>
  )
}
