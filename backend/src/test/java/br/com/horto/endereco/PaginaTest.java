package br.com.horto.endereco;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class PaginaTest extends BaseApi {

    private static final String NOME = "Flor \"da\" <b>Ana</b> & 'Cia'";

    @Test
    void dadosDaLojaCertaSaemEscapados() throws Exception {
        Navegador admin = admin();
        Horto horto = criarHorto(admin, Map.of("nome", NOME));
        Horto outro = criarHorto(admin);
        Map<String, Object> visual = visual(0);
        visual.put("frase", "\"><script>alert(1)</script>");
        admin.put("/api/admin/hortos/" + horto.id() + "/visual", visual).andExpect(status().isOk());

        String html = em(horto.host()).get("/").andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "text/html;charset=UTF-8"))
                .andExpect(header().string("Cache-Control", "no-cache"))
                .andExpect(header().doesNotExist("Set-Cookie"))
                .andReturn().getResponse().getContentAsString();
        assertThat(html)
                .contains("<title>Flor &quot;da&quot; &lt;b&gt;Ana&lt;/b&gt; &amp; &#39;Cia&#39;</title>")
                .contains("property=\"og:title\" content=\"Flor &quot;da&quot;")
                .contains("name=\"description\" content=\"&quot;&gt;&lt;script&gt;")
                .contains("name=\"theme-color\" content=\"#faf5e6\"")
                .contains("property=\"og:url\" content=\"http://" + horto.host() + ":5181/\"")
                .contains("property=\"og:locale\" content=\"pt_BR\"")
                .contains("rel=\"preload\" as=\"fetch\" href=\"/api/publico/loja\"")
                .contains("rel=\"icon\" href=\"data:image/svg+xml,")
                .doesNotContain("<b>", "<script>", "og:image", "noindex", "app:inicio", outro.slug());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/p/12", "/lista", "/privacidade", "/pronto", "/hortos/3/visual"})
    void rotasDoSiteDevolvemAPagina(String caminho) throws Exception {
        String host = criarHorto(admin()).host();
        em(host).get(caminho).andExpect(status().isOk())
                .andExpect(content().string(containsString("href=\"http://" + host + ":5181" + caminho + "\"")));
    }

    @ParameterizedTest
    @ValueSource(strings = {"/assets/nada.js", "/assets/", "/assets", "/arquivo.php", "/.env", "/index.html",
            "/site/index.html", "/a/b/c.map"})
    void arquivoInexistenteNaoViraPagina(String caminho) throws Exception {
        em(criarHorto(admin()).host()).get(caminho).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.codigo").value("NAO_ENCONTRADO"));
    }

    @Test
    void painelEAdminNaoSaoIndexados() throws Exception {
        for (String host : new String[] {"painel.localhost", "admin.localhost"}) {
            em(host).get("/entrar").andExpect(status().isOk())
                    .andExpect(header().string("X-Robots-Tag", "noindex"))
                    .andExpect(content().string(containsString("name=\"robots\" content=\"noindex\"")))
                    .andExpect(content().string(not(containsString("og:"))));
            em(host).get("/robots.txt").andExpect(content().string("User-agent: *\nDisallow:\n"));
            em(host).get("/sitemap.xml").andExpect(status().isNotFound());
        }
    }

    @Test
    void robotsESitemapSaoDaLoja() throws Exception {
        String host = criarHorto(admin()).host();
        em(host).get("/robots.txt").andExpect(status().isOk()).andExpect(content().string(
                "User-agent: *\nDisallow: /lista\nDisallow: /pronto\n\nSitemap: http://" + host
                        + ":5181/sitemap.xml\n"));
        em(host).get("/sitemap.xml").andExpect(status().isOk())
                .andExpect(content().string(containsString("<loc>http://" + host + ":5181/</loc>")))
                .andExpect(content().string(containsString("<loc>http://" + host + ":5181/privacidade</loc>")));
    }

    @Test
    void todaRespostaLevaOsCabecalhosDeSeguranca() throws Exception {
        for (String caminho : new String[] {"/", "/api/acesso/eu", "/api/nada", "/nada.js"}) {
            em("admin.localhost").get(caminho)
                    .andExpect(header().string("Content-Security-Policy",
                            "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
                                    + "img-src 'self' blob: data:; font-src 'self'; connect-src 'self'; "
                                    + "form-action 'self'; base-uri 'none'; frame-ancestors 'none'; "
                                    + "object-src 'none'"))
                    .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                    .andExpect(header().string("Referrer-Policy", "same-origin"))
                    .andExpect(header().doesNotExist("Strict-Transport-Security"));
        }
        em("admin.localhost").get("/api/acesso/eu").andExpect(header().string("Cache-Control", "no-store"));
    }
}
