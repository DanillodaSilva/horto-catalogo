package br.com.horto.midia;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.awt.image.DataBuffer;
import java.awt.image.SampleModel;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.locks.ReentrantLock;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageTypeSpecifier;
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
    /** 16 megapixels com 4 canais de 8 bits. Com 16 bits por canal, cabe metade dos pontos. */
    private static final long MAXIMO_DE_MEMORIA = MAXIMO_DE_PONTOS * 4;
    /** O leitor guarda linhas inteiras à parte: uma "foto" de um ponto de altura gastaria o triplo. */
    private static final long MAXIMO_DA_LINHA = 1024 * 1024;
    private static final long MEMORIA_DE_FOTO_PESADA = MAXIMO_DE_MEMORIA / 2;
    /** Um JPEG progressivo comum tem perto de 10. */
    private static final int MAXIMO_DE_VARREDURAS = 64;
    private static final double QUALIDADE = 0.82;
    /** Só a tela densa de celular escolhe esta, e nela a diferença não aparece: a capa abre antes. */
    private static final double QUALIDADE_DA_MEDIA = 0.72;

    /** Uma foto pesada por vez: duas abertas juntas não caberiam com folga na memória do servidor. */
    private final ReentrantLock pesadas = new ReentrantLock(true);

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
            if (origem == FormatoMidia.JPEG && temVarredurasDemais(arquivo)) {
                throw new ErroApi(CodigoErro.FOTO_INVALIDA);
            }
            Medidas medidas = conferir(arquivo, origem);
            FormatoMidia formato = FormatoMidia.JPEG;
            BufferedImage imagem = null;
            int largura = 0;
            int altura = 0;
            Map<TamanhoFoto, byte[]> versoes = new EnumMap<>(TamanhoFoto.class);
            for (TamanhoFoto tamanho : TamanhoFoto.de(tipo)) {
                int lado = Math.min(medidas.maiorLado(), tamanho.maiorLado());
                if (imagem == null) {
                    imagem = abrirReduzida(arquivo, origem, medidas, lado);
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
                versoes.put(tamanho, gravar(imagem, formato, tamanho));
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
    private static Medidas conferir(byte[] arquivo, FormatoMidia formato) throws IOException {
        return comLeitor(arquivo, formato, leitor -> {
            int largura = leitor.getWidth(0);
            int altura = leitor.getHeight(0);
            long pontos = (long) largura * altura;
            if (pontos > MAXIMO_DE_PONTOS) {
                throw new ErroApi(CodigoErro.FOTO_GRANDE);
            }
            int bytes = bytesPorPonto(leitor.getImageTypes(0).next(), formato);
            long memoria = pontos * bytes;
            if (memoria > MAXIMO_DE_MEMORIA || (long) largura * bytes > MAXIMO_DA_LINHA) {
                throw new ErroApi(CodigoErro.FOTO_GRANDE);
            }
            return new Medidas(largura, altura, memoria);
        });
    }

    /**
     * Cada varredura repassa a foto inteira, então poucos megabytes com milhares delas ocupariam o servidor
     * por muito tempo. Pula os blocos pelo tamanho: a miniatura da câmera tem as próprias marcas.
     */
    private static boolean temVarredurasDemais(byte[] arquivo) {
        int varreduras = 0;
        int i = INICIO_JPEG.length - 1;
        while (i + 3 < arquivo.length) {
            int marca = arquivo[i + 1] & 0xFF;
            // 0xFF seguido de 0x00 é dado; seguido de outro 0xFF, enchimento. Até 0xD8 a marca não tem tamanho.
            if (arquivo[i] != (byte) 0xFF || marca <= 0x01 || marca == 0xFF || marca >= 0xD0 && marca <= 0xD8) {
                i++;
            } else if (marca == 0xD9) {
                return false;
            } else {
                if (marca == 0xDA && ++varreduras > MAXIMO_DE_VARREDURAS) {
                    return true;
                }
                i += 2 + ((arquivo[i + 2] & 0xFF) << 8 | arquivo[i + 3] & 0xFF);
            }
        }
        return false;
    }

    private static int bytesPorPonto(ImageTypeSpecifier tipo, FormatoMidia formato) {
        SampleModel modelo = tipo.getSampleModel();
        int bytes = DataBuffer.getDataTypeSize(modelo.getTransferType()) * modelo.getNumDataElements() / 8;
        boolean incomum = tipo.getBufferedImageType() == BufferedImage.TYPE_CUSTOM
                || tipo.getBufferedImageType() == BufferedImage.TYPE_USHORT_GRAY;
        // Para reduzir um formato incomum, o Java faz antes uma cópia inteira com 4 bytes por ponto.
        return incomum && !abreEmFormatoComum(tipo, formato) ? bytes + 4 : bytes;
    }

    private static boolean abreEmFormatoComum(ImageTypeSpecifier tipo, FormatoMidia formato) {
        return formato == FormatoMidia.PNG && tipo.getNumBands() >= 3;
    }

    private BufferedImage abrirReduzida(byte[] arquivo, FormatoMidia origem, Medidas medidas, int lado)
            throws IOException {
        boolean pesada = medidas.memoria() > MEMORIA_DE_FOTO_PESADA;
        if (pesada) {
            pesadas.lock();
        }
        try {
            if (origem == FormatoMidia.PNG) {
                return Thumbnails.of(abrirPng(arquivo, medidas)).size(lado, lado).asBufferedImage();
            }
            // Lida dos bytes, porque só assim a orientação da câmera é aplicada. Com
            // ImageIO.setUseCache(false) ela se perde em parte das fotos.
            return Thumbnails.of(new ByteArrayInputStream(arquivo)).size(lado, lado).asBufferedImage();
        } finally {
            if (pesada) {
                pesadas.unlock();
            }
        }
    }

    /**
     * Abre as coloridas já em 8 bits por canal e em um formato que o Java reduz direto. No formato padrão
     * do leitor, a redução faria mais uma cópia inteira da imagem.
     */
    private static BufferedImage abrirPng(byte[] arquivo, Medidas medidas) throws IOException {
        return comLeitor(arquivo, FormatoMidia.PNG, leitor -> {
            ImageReadParam opcoes = leitor.getDefaultReadParam();
            ImageTypeSpecifier tipo = leitor.getImageTypes(0).next();
            if (abreEmFormatoComum(tipo, FormatoMidia.PNG)) {
                opcoes.setDestination(new BufferedImage(medidas.largura(), medidas.altura(),
                        tipo.getNumBands() == 4 ? BufferedImage.TYPE_4BYTE_ABGR : BufferedImage.TYPE_3BYTE_BGR));
            }
            return leitor.read(0, opcoes);
        });
    }

    /** Sem os metadados: um comentário compactado também pode ocupar gigabytes. */
    private static <T> T comLeitor(byte[] arquivo, FormatoMidia formato, Leitura<T> leitura) throws IOException {
        ImageReader leitor = ImageIO.getImageReadersByFormatName(formato.name()).next();
        try (ImageInputStream entrada = new MemoryCacheImageInputStream(new ByteArrayInputStream(arquivo))) {
            leitor.setInput(entrada, true, true);
            return leitura.com(leitor);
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

    private static byte[] gravar(BufferedImage imagem, FormatoMidia formato, TamanhoFoto tamanho)
            throws IOException {
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        if (formato == FormatoMidia.PNG) {
            ImageIO.write(imagem, "png", saida);
        } else {
            double qualidade = tamanho == TamanhoFoto.MEDIA ? QUALIDADE_DA_MEDIA : QUALIDADE;
            Thumbnails.of(imagem).scale(1).outputFormat("jpg").outputQuality(qualidade).toOutputStream(saida);
        }
        return saida.toByteArray();
    }

    private static boolean comecaCom(byte[] arquivo, byte[] inicio) {
        return arquivo.length > inicio.length
                && Arrays.equals(arquivo, 0, inicio.length, inicio, 0, inicio.length);
    }

    private interface Leitura<T> {
        T com(ImageReader leitor) throws IOException;
    }

    private record Medidas(int largura, int altura, long memoria) {

        int maiorLado() {
            return Math.max(largura, altura);
        }
    }
}
