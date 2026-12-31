package br.com.horto.midia;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

class FotosTest extends BaseApi {

    private static final String ENVIO = "/api/painel/midia";
    private static final String[] TAMANHOS = {"grande", "media", "pequena"};

    @Autowired
    private MidiaRepositorio midias;

    @Autowired
    private LimpezaDeFotos limpeza;

    private Navegador admin;
    private Horto horto;
    private Navegador painel;

    @BeforeEach
    void preparar() throws Exception {
        admin = admin();
        horto = criarHorto(admin);
        painel = painel(horto);
    }

    @Test
    void produtoGanhaTresTamanhosSemAmpliar() throws Exception {
        String id = enviar(ImagensDeTeste.jpeg(1600, 800));
        assertThat(id).matches("[A-Za-z0-9_-]{22}");
        assertThat(medidas(id, "grande")).isEqualTo("1200x600");
        assertThat(medidas(id, "media")).isEqualTo("800x400");
        assertThat(medidas(id, "pequena")).isEqualTo("480x240");
        long gravados = 0;
        for (String tamanho : TAMANHOS) {
            gravados += Files.size(arquivo(id, tamanho));
        }
        // O espaço da loja conta os três.
        assertThat(jdbc.queryForObject("select bytes from midia where id = ?", Long.class, id)).isEqualTo(gravados);
        Midia midia = midias.findById(id).orElseThrow();
        assertThat(midia.tipo()).isEqualTo(TipoMidia.PRODUTO);
        assertThat(midia.formato()).isEqualTo(FormatoMidia.JPEG);
        assertThat(midia.lojaId()).isEqualTo(horto.id());

        String pequena = enviar(ImagensDeTeste.jpeg(300, 200));
        assertThat(medidas(pequena, "grande")).isEqualTo("300x200");
        assertThat(medidas(pequena, "media")).isEqualTo("300x200");
        assertThat(medidas(pequena, "pequena")).isEqualTo("300x200");
    }

    @Test
    void fotoAntigaSemMediaRespondeComAGrande() throws Exception {
        String capa = ler(admin.enviarFoto(envioAdmin("CAPA"), ImagensDeTeste.jpeg(1600, 800))
                .andExpect(status().isCreated())).at("/id").asString();
        assertThat(medidas(capa, "media")).isEqualTo("800x400");
        Files.delete(arquivo(capa, "media"));
        String endereco = "/midia/" + capa + "/media";
        em(horto.host()).get(endereco).andExpect(status().isOk())
                .andExpect(content().contentType("image/jpeg"))
                .andExpect(content().bytes(baixar(capa, "grande")))
                .andExpect(header().string("Cache-Control", "max-age=31536000, public, immutable"));
        admin.get(endereco).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "max-age=31536000, private, immutable"));
        em(criarHorto(admin).host()).get(endereco).andExpect(status().isNotFound());
        em("painel.localhost").get(endereco).andExpect(status().isUnauthorized());

        // Só a média tem substituta, e sem a grande não sobra nada.
        Files.delete(arquivo(capa, "pequena"));
        em(horto.host()).get("/midia/" + capa + "/pequena").andExpect(status().isNotFound());
        Files.delete(arquivo(capa, "grande"));
        em(horto.host()).get(endereco).andExpect(status().isNotFound());
    }

    @Test
    void fotoEmPeContinuaEmPeESemLocalizacao() throws Exception {
        byte[] original = ImagensDeTeste.jpegGiradoComLocalizacao(800, 400);
        assertThat(texto(original)).contains("Exif", ImagensDeTeste.LOCAL_ESCONDIDO);
        String id = enviar(original);
        assertThat(medidas(id, "grande")).isEqualTo("400x800");
        assertThat(medidas(id, "media")).isEqualTo("400x800");
        assertThat(medidas(id, "pequena")).isEqualTo("240x480");
        for (String tamanho : TAMANHOS) {
            assertThat(texto(baixar(id, tamanho))).doesNotContain("Exif", ImagensDeTeste.LOCAL_ESCONDIDO);
        }
    }

    @Test
    void pngTransparenteGanhaFundoBrancoNoProdutoEFicaPngNoLogo() throws Exception {
        String produto = enviar(ImagensDeTeste.pngTransparente(400, 400));
        assertThat(new Color(ImagensDeTeste.abrir(baixar(produto, "grande")).getRGB(390, 390)).getGreen())
                .isGreaterThan(240);

        String logo = ler(admin.enviarFoto(envioAdmin("LOGO"), ImagensDeTeste.pngTransparente(600, 300))
                .andExpect(status().isCreated())).at("/id").asString();
        admin.get("/midia/" + logo + "/logo").andExpect(status().isOk())
                .andExpect(content().contentType("image/png"));
        BufferedImage imagem = ImagensDeTeste.abrir(admin.get("/midia/" + logo + "/logo")
                .andReturn().getResponse().getContentAsByteArray());
        assertThat(imagem.getWidth() + "x" + imagem.getHeight()).isEqualTo("240x120");
        assertThat(imagem.getRGB(230, 110) >>> 24).isZero();
        for (String tamanho : TAMANHOS) {
            admin.get("/midia/" + logo + "/" + tamanho).andExpect(status().isNotFound());
        }
    }

    @Test
    void arquivosQueNaoSaoFotoSaoRecusados() throws Exception {
        byte[] svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>"
                .getBytes(StandardCharsets.UTF_8);
        byte[] gif = "GIF89a-conteudo-qualquer".getBytes(StandardCharsets.US_ASCII);
        recusar(svg, 415, "FOTO_TIPO");
        recusar(gif, 415, "FOTO_TIPO");
        recusar(new byte[0], 415, "FOTO_TIPO");
        byte[] corrompida = Arrays.copyOf(HexFormat.of().parseHex("ffd8ffe0"), 5000);
        recusar(corrompida, 422, "FOTO_INVALIDA");
        recusar(Arrays.copyOf(ImagensDeTeste.pngTransparente(300, 300), 60), 422, "FOTO_INVALIDA");
        painel.post(ENVIO, Map.of()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("REQUISICAO_INVALIDA"));
    }

    @Test
    void fotoGrandeDemaisEhRecusada() throws Exception {
        byte[] jpeg = ImagensDeTeste.jpeg(200, 200);
        painel.enviarFoto(ENVIO, Arrays.copyOf(jpeg, 5 * 1024 * 1024)).andExpect(status().isCreated());
        recusar(Arrays.copyOf(jpeg, 5 * 1024 * 1024 + 1), 413, "FOTO_GRANDE");
        byte[] enorme = ImagensDeTeste.pngEnorme(5000, 3201);
        assertThat(enorme.length).isLessThan(100_000);
        recusar(enorme, 413, "FOTO_GRANDE");
    }

    @Test
    void cadaContextoVeSoAsFotosQueDeve() throws Exception {
        String id = enviar(ImagensDeTeste.jpeg(100, 100));
        String endereco = "/midia/" + id + "/grande";
        Horto outro = criarHorto(admin);

        em(horto.host()).get(endereco).andExpect(status().isOk())
                .andExpect(content().contentType("image/jpeg"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", "max-age=31536000, public, immutable"))
                .andExpect(header().doesNotExist("Set-Cookie"));
        painel.get(endereco).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "max-age=31536000, private, immutable"));
        admin.get(endereco).andExpect(status().isOk());

        em(outro.host()).get(endereco).andExpect(status().isNotFound());
        painel(outro).get(endereco).andExpect(status().isNotFound());
        em("painel.localhost").get(endereco).andExpect(status().isUnauthorized());
        em("localhost").get(endereco).andExpect(status().isNotFound());

        for (String errado : new String[] {"/midia/" + id + "/logo", "/midia/" + id + "/original",
                "/midia/" + id.toLowerCase() + "x/grande", "/midia/" + id}) {
            em(horto.host()).get(errado).andExpect(status().isNotFound());
        }
        Files.delete(arquivo(id, "grande"));
        em(horto.host()).get(endereco).andExpect(status().isNotFound());
    }

    @Test
    void sessentaFotosPorHora() throws Exception {
        for (int i = 0; i < 60; i++) {
            recusar(new byte[] {1}, 415, "FOTO_TIPO");
        }
        recusar(new byte[] {1}, 429, "LIMITE_FOTOS");
    }

    @Test
    void espacoDaLojaTemLimite() throws Exception {
        String id = enviar(ImagensDeTeste.jpeg(50, 50));
        jdbc.update("update midia set bytes = 1073741824 where id = ?", id);
        recusar(ImagensDeTeste.jpeg(50, 50), 409, "LIMITE_ESPACO");
    }

    @Test
    void limpezaApagaSoFotoAntigaSemUso() throws Exception {
        String antiga = enviar(ImagensDeTeste.jpeg(50, 50));
        String recente = enviar(ImagensDeTeste.jpeg(50, 50));
        String capa = ler(admin.enviarFoto(envioAdmin("CAPA"), ImagensDeTeste.jpeg(60, 60))
                .andExpect(status().isCreated())).at("/id").asString();
        Map<String, Object> visual = visual(0);
        visual.put("capaId", capa);
        admin.put("/api/admin/hortos/" + horto.id() + "/visual", visual).andExpect(status().isOk());
        jdbc.update("update midia set criada_em = utc_timestamp(6) - interval 25 hour where id in (?, ?)",
                antiga, capa);

        limpeza.limpar();

        assertThat(midias.existsById(antiga)).isFalse();
        for (String tamanho : TAMANHOS) {
            assertThat(arquivo(antiga, tamanho)).doesNotExist();
            assertThat(arquivo(recente, tamanho)).exists();
        }
        assertThat(midias.existsById(recente)).isTrue();
        assertThat(midias.existsById(capa)).isTrue();
        assertThat(arquivo(capa, "grande")).exists();
    }

    private String enviar(byte[] foto) throws Exception {
        return ler(painel.enviarFoto(ENVIO, foto).andExpect(status().isCreated())).at("/id").asString();
    }

    private void recusar(byte[] foto, int codigo, String erro) throws Exception {
        ResultActions resposta = painel.enviarFoto(ENVIO, foto);
        resposta.andExpect(status().is(codigo)).andExpect(jsonPath("$.codigo").value(erro));
    }

    private String envioAdmin(String tipo) {
        return "/api/admin/hortos/" + horto.id() + "/midia?tipo=" + tipo;
    }

    private byte[] baixar(String id, String tamanho) throws Exception {
        return em(horto.host()).get("/midia/" + id + "/" + tamanho).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray();
    }

    private String medidas(String id, String tamanho) throws Exception {
        BufferedImage imagem = ImagensDeTeste.abrir(baixar(id, tamanho));
        return imagem.getWidth() + "x" + imagem.getHeight();
    }

    private Path arquivo(String id, String tamanho) {
        return Path.of("target/midia-teste", String.valueOf(horto.id()), id + "-" + tamanho + ".jpg");
    }

    private static String texto(byte[] arquivo) {
        return new String(arquivo, StandardCharsets.ISO_8859_1);
    }
}
