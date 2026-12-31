import { useRef } from 'react'
import { avisarNaLoja } from '../comum/avisarNaLoja'
import { classes } from '../../componentes/estilos'
import { useLoja } from '../comum/useLoja'
import { useFavoritas } from '../favoritas/favoritas'
import { parDeCores } from './cor'
import { movimentoAgora } from './modoLeve'

export function DesenhoDoCoracao() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20.5C5 15.8 2.8 12.4 2.8 8.9A4.8 4.8 0 0 1 12 7.2a4.8 4.8 0 0 1 9.2 1.7c0 3.5-2.2 6.9-9.2 11.6z" />
    </svg>
  )
}

const PETALAS = 8

/** Oito pétalas saem do centro. Devolve como interromper: um segundo toque não empilha outra leva. */
function florescer(botao: HTMLElement, cores: readonly string[]) {
  if (!botao.animate) return () => undefined
  const animacoes: Animation[] = []
  const petalas = Array.from({ length: PETALAS }, (_, indice) => {
    const petala = botao.ownerDocument.createElement('i')
    const [clara, escura] = parDeCores(cores[indice % cores.length] ?? '#ffffff')
    petala.className = 'petala-do-coracao'
    petala.style.background = `linear-gradient(${clara}, ${escura})`
    botao.append(petala)
    const giro = indice * (360 / PETALAS)
    animacoes.push(
      petala.animate(
        [
          { transform: `rotate(${giro}deg) translateY(0) scale(0)`, opacity: 1 },
          { transform: `rotate(${giro}deg) translateY(-31px) scale(1.25)`, opacity: 1, offset: 0.45 },
          { transform: `rotate(${giro}deg) translateY(-31px) scale(1.1)`, opacity: 1, offset: 0.65 },
          { transform: `rotate(${giro + 40}deg) translateY(-62px) scale(.3)`, opacity: 0 },
        ],
        { duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)' },
      ),
    )
    return petala
  })
  const desenho = botao.querySelector('svg')
  if (desenho) {
    animacoes.push(
      desenho.animate(
        [
          { transform: 'scale(.2)' },
          { transform: 'scale(1.45)', offset: 0.4 },
          { transform: 'scale(.9)', offset: 0.7 },
          { transform: 'scale(1)' },
        ],
        { duration: 620, easing: 'ease-out' },
      ),
    )
  }
  const limpar = () => petalas.forEach((petala) => petala.remove())
  void Promise.allSettled(animacoes.map(({ finished }) => finished)).then(limpar)
  return () => {
    animacoes.forEach((animacao) => animacao.cancel())
    limpar()
  }
}

export function Coracao({
  produtoId,
  nome,
  className,
}: {
  produtoId: number
  nome: string
  className?: string
}) {
  const { estilo } = useLoja()
  const { tem, alternar } = useFavoritas()
  const parar = useRef<(() => void) | null>(null)

  function aoTocar(botao: HTMLElement) {
    parar.current?.()
    parar.current = null
    const resultado = alternar(produtoId)
    if (resultado === 'cheia') {
      avisarNaLoja('Você já guardou 100 flores. Tire uma para guardar outra.')
      return
    }
    if (resultado === 'desmarcou') return
    avisarNaLoja(`${nome} nas favoritas`)
    if (movimentoAgora() !== 'cheio') return
    parar.current = florescer(botao, estilo.petalas.cores)
    if (botao.closest('dialog')) return
    botao.ownerDocument
      .querySelector('[data-favoritas]')
      ?.animate?.(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }],
        { duration: 420, delay: 380 },
      )
  }

  return (
    <button
      type="button"
      className={classes('coracao', className)}
      aria-label={`Favoritar ${nome}`}
      aria-pressed={tem(produtoId)}
      onClick={(evento) => aoTocar(evento.currentTarget)}
    >
      <DesenhoDoCoracao />
    </button>
  )
}
