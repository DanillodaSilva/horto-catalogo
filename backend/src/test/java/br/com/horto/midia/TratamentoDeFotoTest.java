package br.com.horto.midia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.Transparency;
import java.awt.color.ColorSpace;
import java.awt.image.BufferedImage;
import java.awt.image.ComponentColorModel;
import java.awt.image.DataBuffer;
import java.io.IOException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** O limite é a memória que a foto ocupa depois de aberta, não só a quantidade de pontos. */
class TratamentoDeFotoTest {

    private final TratamentoDeFoto tratamento = new TratamentoDeFoto();

    @ParameterizedTest
    @CsvSource({"4000, 4000, 16", "2829, 2829, 16", "4001, 4000, 8", "16000000, 1, 8", "300000, 10, 8"})
    void recusaOQueNaoCabeNaMemoria(int largura, int altura, int bits) {
        byte[] foto = ImagensDeTeste.pngVazio(largura, altura, bits);
        assertThat(foto.length).isLessThan(300_000);
        assertThatThrownBy(() -> tratamento.tratar(foto, FormatoMidia.PNG, TipoMidia.PRODUTO))
                .isInstanceOfSatisfying(ErroApi.class,
                        e -> assertThat(e.codigo()).isEqualTo(CodigoErro.FOTO_GRANDE));
    }

    @ParameterizedTest
    @CsvSource({"4000, 4000, 8", "2000, 2000, 16"})
    void aceitaAteOLimite(int largura, int altura, int bits) {
        FotoTratada foto = tratamento.tratar(ImagensDeTeste.pngVazio(largura, altura, bits), FormatoMidia.PNG,
                TipoMidia.PRODUTO);
        assertThat(foto.largura()).isEqualTo(1200);
        assertThat(foto.altura()).isEqualTo(1200);
    }

    @ParameterizedTest
    @CsvSource({"3, true, false", "3, false, false", "4, true, false", "4, false, true", "1, false, false",
            "2, false, false"})
    void coresDoPngContinuamCertas(int canais, boolean dezesseisBits, boolean entrelacado) throws IOException {
        boolean alfa = canais % 2 == 0;
        var modelo = new ComponentColorModel(
                ColorSpace.getInstance(canais > 2 ? ColorSpace.CS_sRGB : ColorSpace.CS_GRAY), alfa, false,
                alfa ? Transparency.TRANSLUCENT : Transparency.OPAQUE,
                dezesseisBits ? DataBuffer.TYPE_USHORT : DataBuffer.TYPE_BYTE);
        var imagem = new BufferedImage(modelo, modelo.createCompatibleWritableRaster(900, 600), false, null);
        Graphics2D desenho = imagem.createGraphics();
        desenho.setColor(Color.WHITE);
        desenho.fillRect(0, 0, 900, 600);
        desenho.setColor(canais > 2 ? new Color(200, 40, 80) : Color.BLACK);
        desenho.fillRect(0, 0, 450, 600);
        desenho.dispose();

        FotoTratada foto = tratamento.tratar(ImagensDeTeste.png(imagem, entrelacado), FormatoMidia.PNG,
                TipoMidia.PRODUTO);
        BufferedImage pequena = ImagensDeTeste.abrir(foto.versoes().get(TamanhoFoto.PEQUENA));
        assertThat(pequena.getWidth() + "x" + pequena.getHeight()).isEqualTo("480x320");
        parecido(pequena.getRGB(100, 160), canais > 2 ? new Color(200, 40, 80) : Color.BLACK);
        parecido(pequena.getRGB(400, 160), Color.WHITE);
    }

    /** Cada varredura repassa a foto inteira: milhares delas prenderiam as vagas por muito tempo. */
    @Test
    void recusaJpegComVarredurasDemais() throws IOException {
        byte[] foto = ImagensDeTeste.jpegProgressivo(300, 200, 1000);
        assertThatThrownBy(() -> tratamento.tratar(foto, FormatoMidia.JPEG, TipoMidia.PRODUTO))
                .isInstanceOfSatisfying(ErroApi.class,
                        e -> assertThat(e.codigo()).isEqualTo(CodigoErro.FOTO_INVALIDA));
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 50})
    void aceitaJpegProgressivoComum(int repeticoes) throws IOException {
        FotoTratada foto = tratamento.tratar(ImagensDeTeste.jpegProgressivo(1600, 800, repeticoes),
                FormatoMidia.JPEG, TipoMidia.PRODUTO);
        assertThat(foto.largura() + "x" + foto.altura()).isEqualTo("1200x600");
    }

    private static void parecido(int obtida, Color esperada) {
        Color cor = new Color(obtida);
        assertThat(Math.abs(cor.getRed() - esperada.getRed())).as(cor.toString()).isLessThan(8);
        assertThat(Math.abs(cor.getGreen() - esperada.getGreen())).as(cor.toString()).isLessThan(8);
        assertThat(Math.abs(cor.getBlue() - esperada.getBlue())).as(cor.toString()).isLessThan(8);
    }
}
