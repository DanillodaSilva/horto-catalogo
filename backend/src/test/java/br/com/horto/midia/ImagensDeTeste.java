package br.com.horto.midia;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.zip.CRC32;
import java.util.zip.DeflaterOutputStream;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;

public final class ImagensDeTeste {

    static final String LOCAL_ESCONDIDO = "LOCAL-ESCONDIDO";

    private ImagensDeTeste() {}

    public static byte[] jpeg(int largura, int altura) {
        return gerar(largura, altura, BufferedImage.TYPE_INT_RGB, "jpg");
    }

    static byte[] pngTransparente(int largura, int altura) {
        return gerar(largura, altura, BufferedImage.TYPE_INT_ARGB, "png");
    }

    /** Um bit por ponto: medidas enormes em um arquivo pequeno. */
    static byte[] pngEnorme(int largura, int altura) {
        return gerar(largura, altura, BufferedImage.TYPE_BYTE_BINARY, "png");
    }

    /** Escrito à mão, linha a linha, com todos os pontos transparentes: o arquivo fica minúsculo. */
    static byte[] pngVazio(int largura, int altura, int bits) {
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        try {
            DataOutputStream png = new DataOutputStream(saida);
            png.write(HexFormat.of().parseHex("89504e470d0a1a0a"));
            bloco(png, "IHDR", ByteBuffer.allocate(13).putInt(largura).putInt(altura)
                    .put((byte) bits).put((byte) 6).array());
            ByteArrayOutputStream pontos = new ByteArrayOutputStream();
            try (DeflaterOutputStream compactado = new DeflaterOutputStream(pontos)) {
                byte[] linha = new byte[1 + largura * 4 * bits / 8];
                for (int i = 0; i < altura; i++) {
                    compactado.write(linha);
                }
            }
            bloco(png, "IDAT", pontos.toByteArray());
            bloco(png, "IEND", new byte[0]);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return saida.toByteArray();
    }

    private static void bloco(DataOutputStream png, String nome, byte[] dados) throws IOException {
        byte[] conteudo = ByteBuffer.allocate(4 + dados.length)
                .put(nome.getBytes(StandardCharsets.US_ASCII)).put(dados).array();
        CRC32 soma = new CRC32();
        soma.update(conteudo);
        png.writeInt(dados.length);
        png.write(conteudo);
        png.writeInt((int) soma.getValue());
    }

    static byte[] png(BufferedImage imagem, boolean entrelacado) throws IOException {
        ImageWriter gravador = ImageIO.getImageWritersByFormatName("png").next();
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        try (ImageOutputStream destino = ImageIO.createImageOutputStream(saida)) {
            ImageWriteParam opcoes = gravador.getDefaultWriteParam();
            opcoes.setProgressiveMode(entrelacado ? ImageWriteParam.MODE_DEFAULT : ImageWriteParam.MODE_DISABLED);
            gravador.setOutput(destino);
            gravador.write(null, new IIOImage(imagem, null, null), opcoes);
        } finally {
            gravador.dispose();
        }
        return saida.toByteArray();
    }

    /** Progressivo de verdade, com a última varredura repetida e marcas falsas dentro de um comentário. */
    static byte[] jpegProgressivo(int largura, int altura, int repeticoes) throws IOException {
        ImageWriter gravador = ImageIO.getImageWritersByFormatName("jpeg").next();
        ByteArrayOutputStream original = new ByteArrayOutputStream();
        try (ImageOutputStream destino = ImageIO.createImageOutputStream(original)) {
            ImageWriteParam opcoes = gravador.getDefaultWriteParam();
            opcoes.setProgressiveMode(ImageWriteParam.MODE_DEFAULT);
            gravador.setOutput(destino);
            gravador.write(null, new IIOImage(abrir(jpeg(largura, altura)), null, null), opcoes);
        } finally {
            gravador.dispose();
        }
        byte[] jpeg = original.toByteArray();
        int ultima = jpeg.length - 2;
        while (jpeg[ultima] != (byte) 0xFF || jpeg[ultima + 1] != (byte) 0xDA) {
            ultima--;
        }
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        saida.write(jpeg, 0, 2);
        saida.write(HexFormat.of().parseHex("fffe00ca" + "ffda".repeat(100)));
        saida.write(jpeg, 2, jpeg.length - 4);
        for (int i = 0; i < repeticoes; i++) {
            saida.write(jpeg, ultima, jpeg.length - 2 - ultima);
        }
        saida.write(jpeg, jpeg.length - 2, 2);
        return saida.toByteArray();
    }

    private static byte[] gerar(int largura, int altura, int tipo, String formato) {
        BufferedImage imagem = new BufferedImage(largura, altura, tipo);
        Graphics2D desenho = imagem.createGraphics();
        desenho.setColor(Color.RED);
        desenho.fillRect(0, 0, largura / 2, altura / 2);
        desenho.dispose();
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        try {
            ImageIO.write(imagem, formato, saida);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return saida.toByteArray();
    }

    /** Foto deitada com a marca "girar" da câmera e coordenadas no EXIF. */
    static byte[] jpegGiradoComLocalizacao(int largura, int altura) throws IOException {
        byte[] texto = (LOCAL_ESCONDIDO + "\0").getBytes(StandardCharsets.US_ASCII);
        ByteArrayOutputStream exif = new ByteArrayOutputStream();
        DataOutputStream dados = new DataOutputStream(exif);
        dados.write("Exif\0\0MM".getBytes(StandardCharsets.US_ASCII));
        dados.writeShort(42);
        dados.writeInt(8);
        dados.writeShort(3);
        campo(dados, 0x010E, 2, texto.length, 50);
        campo(dados, 0x0112, 3, 1, 6 << 16);
        campo(dados, 0x8825, 4, 1, 50 + texto.length);
        dados.writeInt(0);
        dados.write(texto);
        dados.writeShort(1);
        campo(dados, 1, 2, 2, 'S' << 24);
        dados.writeInt(0);

        byte[] jpeg = jpeg(largura, altura);
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        DataOutputStream arquivo = new DataOutputStream(saida);
        arquivo.write(jpeg, 0, 2);
        arquivo.writeShort(0xFFE1);
        arquivo.writeShort(exif.size() + 2);
        arquivo.write(exif.toByteArray());
        arquivo.write(Arrays.copyOfRange(jpeg, 2, jpeg.length));
        return saida.toByteArray();
    }

    private static void campo(DataOutputStream dados, int marca, int tipo, int quantos, int valor)
            throws IOException {
        dados.writeShort(marca);
        dados.writeShort(tipo);
        dados.writeInt(quantos);
        dados.writeInt(valor);
    }

    static BufferedImage abrir(byte[] arquivo) throws IOException {
        return ImageIO.read(new ByteArrayInputStream(arquivo));
    }
}
