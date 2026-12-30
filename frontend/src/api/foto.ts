import type { TamanhoFoto } from './tipos'

export function urlFoto(id: string, tamanho: TamanhoFoto) {
  return `/midia/${id}/${tamanho}`
}

/** As larguras de foto, para o navegador escolher. */
export function larguras(id: string) {
  return `${urlFoto(id, 'pequena')} 480w, ${urlFoto(id, 'media')} 800w, ${urlFoto(id, 'grande')} 1200w`
}

/** A foto nem saiu do aparelho. A mensagem já é a da tela. */
export class ErroFoto extends Error {}

const LADO_MAXIMO = 1600
// A logo aparece com até 240 px, e em PNG 1.600 px passaria do limite de 5 MB.
const LADO_MAXIMO_LOGO = 800

export function medidasReduzidas(largura: number, altura: number, maximo: number) {
  const escala = Math.min(1, maximo / Math.max(largura, altura))
  return {
    largura: Math.max(1, Math.round(largura * escala)),
    altura: Math.max(1, Math.round(altura * escala)),
  }
}

/**
 * Reduz no navegador antes de enviar. Sai em JPEG; só a logo que pode ter transparência
 * (PNG ou WebP) sai em PNG. Regravar também tira a localização e os outros dados da foto.
 */
export async function reduzirFoto(arquivo: File, tipo: 'foto' | 'logo'): Promise<Blob> {
  if (arquivo.type === 'image/svg+xml' || (arquivo.type && !arquivo.type.startsWith('image/'))) {
    throw new ErroFoto('Use uma foto JPG ou PNG.')
  }
  const endereco = URL.createObjectURL(arquivo)
  try {
    // <img> já entrega a foto em pé: o navegador aplica a orientação da câmera.
    const imagem = new Image()
    imagem.src = endereco
    await imagem.decode()

    const { largura, altura } = medidasReduzidas(
      imagem.naturalWidth,
      imagem.naturalHeight,
      tipo === 'logo' ? LADO_MAXIMO_LOGO : LADO_MAXIMO,
    )
    const tela = document.createElement('canvas')
    tela.width = largura
    tela.height = altura
    const pincel = tela.getContext('2d')
    if (!pincel) throw new Error('Sem canvas')

    const png = tipo === 'logo' && /^image\/(png|webp)$/.test(arquivo.type)
    if (!png) {
      // JPEG não tem transparência: sem isto o fundo sairia preto.
      pincel.fillStyle = '#fff'
      pincel.fillRect(0, 0, largura, altura)
    }
    pincel.imageSmoothingQuality = 'high'
    pincel.drawImage(imagem, 0, 0, largura, altura)

    const saida = await new Promise<Blob | null>((pronto) => {
      tela.toBlob(pronto, png ? 'image/png' : 'image/jpeg', 0.85)
    })
    if (!saida) throw new Error('Sem saída')
    return saida
  } catch {
    throw new ErroFoto('Não deu para abrir essa foto. Tente outra.')
  } finally {
    URL.revokeObjectURL(endereco)
  }
}

export function formularioDaFoto(foto: Blob) {
  const formulario = new FormData()
  formulario.append('arquivo', foto, foto.type === 'image/png' ? 'foto.png' : 'foto.jpg')
  return formulario
}
