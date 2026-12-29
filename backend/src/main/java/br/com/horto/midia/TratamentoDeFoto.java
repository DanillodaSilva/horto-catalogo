package br.com.horto.midia;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.HexFormat;
import java.util.Map;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.MemoryCacheImageInputStream;
import net.coobird.thumbnailator.Thumbnails;
import org.springframework.stereotype.Component;

/**
 * Refaz a foto do zero, a partir dos pontos da imagem: localização e outros dados escondidos no arquivo
 * original não passam para as versões geradas.
 */
@Component
class TratamentoDeFoto {

    private static final byte[] INICIO_JPEG = HexFormat.of().parseHex("ffd8ff");
    private static final byte[] INICIO_PNG = HexFormat.of().parseHex("89504e470d0a1a0a");
    private static final long MAXIMO_DE_PONTOS = 16_000_000;
    private static final double QUALIDADE = 0.82;

    /** O tipo vem do conteúdo; o nome e o tipo informados pelo navegador são ignorados. */
    FormatoMidia identificar(byte[] arquivo) {
        if (comecaCom(arquivo, INICIO_JPEG)) {
            return FormatoMidia.JPEG;
        }
        if (comecaCom(arquivo, INICIO_PNG)) {
            return FormatoMidia.PNG;
        }
        throw new ErroApi(CodigoErro.FOTO_TIPO);
    }

    FotoTratada tratar(byte[] arquivo, FormatoMidia origem, TipoMidia tipo) {
        try {
            int maiorLado = maiorLado(arquivo, origem);
            BufferedImage imagem = null;
            FormatoMidia formato = FormatoMidia.JPEG;
            int largura = 0;
            int altura = 0;
            Map<TamanhoFoto, byte[]> versoes = new EnumMap<>(TamanhoFoto.class);
            for (TamanhoFoto tamanho : TamanhoFoto.de(tipo)) {
                int lado = Math.min(maiorLado, tamanho.maiorLado());
                if (imagem == null) {
                    // Lida dos bytes, porque só assim a orientação da câmera é aplicada. Com
                    // ImageIO.setUseCache(false) ela se perde em parte das fotos.
                    imagem = Thumbnails.of(new ByteArrayInputStream(arquivo)).size(lado, lado).asBufferedImage();
                    if (tipo == TipoMidia.LOGO && imagem.getColorModel().hasAlpha()) {
                        formato = FormatoMidia.PNG;
                    } else {
                        imagem = comFundoBranco(imagem);
                    }
                    largura = imagem.getWidth();
                    altura = imagem.getHeight();
                } else {
                    imagem = Thumbnails.of(imagem).size(lado, lado).asBufferedImage();
                }
                versoes.put(tamanho, gravar(imagem, formato));
            }
            return new FotoTratada(formato, largura, altura, versoes);
        } catch (IOException | RuntimeException e) {
            if (e instanceof ErroApi conhecido) {
                throw conhecido;
            }
            throw new ErroApi(CodigoErro.FOTO_INVALIDA);
        }
    }

    /** Lê só o cabeçalho: uma imagem pequena no disco pode ocupar gigabytes depois de aberta. */
    private static int maiorLado(byte[] arquivo, FormatoMidia formato) throws IOException {
        ImageReader leitor = ImageIO.getImageReadersByFormatName(formato.name()).next();
        try (ImageInputStream entrada = new MemoryCacheImageInputStream(new ByteArrayInputStream(arquivo))) {
            leitor.setInput(entrada, true, true);
            int largura = leitor.getWidth(0);
            int altura = leitor.getHeight(0);
            if ((long) largura * altura > MAXIMO_DE_PONTOS) {
                throw new ErroApi(CodigoErro.FOTO_GRANDE);
            }
            return Math.max(largura, altura);
        } finally {
            leitor.dispose();
        }
    }

    /** JPEG não tem transparência; sem isso, o fundo de um PNG ficaria preto. */
    private static BufferedImage comFundoBranco(BufferedImage imagem) {
        BufferedImage pronta = new BufferedImage(imagem.getWidth(), imagem.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D desenho = pronta.createGraphics();
        try {
            desenho.drawImage(imagem, 0, 0, Color.WHITE, null);
        } finally {
            desenho.dispose();
        }
        return pronta;
    }

    private static byte[] gravar(BufferedImage imagem, FormatoMidia formato) throws IOException {
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        if (formato == FormatoMidia.PNG) {
            ImageIO.write(imagem, "png", saida);
        } else {
            Thumbnails.of(imagem).scale(1).outputFormat("jpg").outputQuality(QUALIDADE).toOutputStream(saida);
        }
        return saida.toByteArray();
    }

    private static boolean comecaCom(byte[] arquivo, byte[] inicio) {
        return arquivo.length > inicio.length
                && Arrays.equals(arquivo, 0, inicio.length, inicio, 0, inicio.length);
    }
}
