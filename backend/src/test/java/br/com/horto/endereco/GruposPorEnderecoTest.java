package br.com.horto.endereco;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import br.com.horto.comum.web.Caminho;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.MvcResult;

class GruposPorEnderecoTest extends BaseApi {

    @ParameterizedTest
    @CsvSource({"painel.localhost,/api/admin/hortos", "painel.localhost,/api/publico/loja",
            "admin.localhost,/api/painel/link", "admin.localhost,/api/publico/loja",
            "localhost,/api/acesso/eu", "localhost,/api/admin/hortos", "localhost,/midia/x/grande",
            "naoexiste.localhost,/api/painel/link", "naoexiste.localhost,/api/publico/loja",
            "admin.localhost,/api/outro", "painel.localhost,/api", "painel.localhost,/api/acessorio"})
    void grupoForaDoSeuEnderecoNaoExiste(String host, String caminho) throws Exception {
        for (HttpMethod metodo : new HttpMethod[] {HttpMethod.GET, HttpMethod.POST, HttpMethod.PUT,
                HttpMethod.DELETE}) {
            em(host).pedir(metodo, caminho, null).andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.codigo").value("NAO_ENCONTRADO"));
        }
    }

    @Test
    void lojaNaoRespondeAcessoPainelNemAdmin() throws Exception {
        Navegador loja = em(criarHorto(admin()).host());
        for (String caminho : new String[] {"/api/acesso/eu", "/api/painel/link", "/api/admin/hortos"}) {
            loja.get(caminho).andExpect(status().isNotFound());
        }
    }

    @Test
    void adminConectadoTambemNaoAlcancaOutroGrupo() throws Exception {
        Navegador admin = admin();
        admin.get("/api/admin/hortos").andExpect(status().isOk());
        admin.get("/api/painel/link").andExpect(status().isNotFound());
    }

    @Test
    void sessaoCopiadaParaOutroEnderecoNaoVale() throws Exception {
        Navegador admin = admin();
        admin.copiarPara("painel.localhost").get("/api/acesso/eu").andExpect(status().isUnauthorized());
        admin.copiarPara("painel.localhost").get("/api/painel/link").andExpect(status().isUnauthorized());
        Navegador painel = painel(criarHorto(admin));
        painel.copiarPara("admin.localhost").get("/api/admin/hortos").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.codigo").value("NAO_AUTENTICADO"));
    }

    @Test
    void avisoDoMercadoPagoPassaSemSessaoNemCsrf() throws Exception {
        MvcResult resposta = em("painel.localhost").post(Caminho.AVISO_MP + "?data.id=1", Map.of()).andReturn();
        assertThat(chegouAoSistema(resposta)).isTrue();
        assertThat(resposta.getResponse().getHeaders("Set-Cookie")).isEmpty();
        assertThat(resposta.getRequest().getSession(false)).isNull();
    }

    @Test
    void avisoDoMercadoPagoSoExisteNoPainel() throws Exception {
        Horto horto = criarHorto(admin());
        jdbc.update("insert into loja_dominio (loja_id, dominio, status) values (?, ?, 'ATIVO')", horto.id(),
                horto.slug() + ".exemplo.com");
        for (String host : new String[] {horto.host(), horto.slug() + ".exemplo.com", "admin.localhost", "localhost",
                "www.localhost", "naoexiste.localhost", "painel.exemplo.com", "127.0.0.1"}) {
            recusado(host, HttpMethod.POST, Caminho.AVISO_MP);
        }
    }

    @Test
    void avisoDoMercadoPagoNaoAbreOutraRota() throws Exception {
        for (String metodo : new String[] {"GET", "HEAD", "PUT", "PATCH", "DELETE", "OPTIONS"}) {
            recusado("painel.localhost", HttpMethod.valueOf(metodo), Caminho.AVISO_MP);
        }
        for (String caminho : new String[] {"/api/avisos", "/api/avisos/", "/api/avisos/outro",
                Caminho.AVISO_MP + "/", Caminho.AVISO_MP + "/x", Caminho.AVISO_MP + "s", "/api/avisos/MercadoPago"}) {
            recusado("painel.localhost", HttpMethod.POST, caminho);
        }
        em("painel.localhost").post("/api/painel/produtos", Map.of()).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigo").value("CSRF_INVALIDO"));
    }

    /** Nenhum filtro barrou: quem respondeu foi um controller, ou a falta dele. */
    private static boolean chegouAoSistema(MvcResult resposta) {
        return resposta.getHandler() != null || resposta.getResolvedException() != null;
    }

    private void recusado(String host, HttpMethod metodo, String caminho) throws Exception {
        MvcResult resposta = em(host).pedir(metodo, caminho, Map.of()).andExpect(status().isNotFound()).andReturn();
        assertThat(chegouAoSistema(resposta)).as(metodo + " " + host + caminho).isFalse();
    }

    @Test
    void versaoRespondeEmTodoEndereco() throws Exception {
        for (String host : new String[] {"localhost", "admin.localhost", "painel.localhost", "nada.localhost"}) {
            em(host).get("/api/versao").andExpect(status().isOk()).andExpect(jsonPath("$.commit").value("local"));
        }
    }
}
