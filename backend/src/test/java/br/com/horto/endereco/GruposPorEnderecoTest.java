package br.com.horto.endereco;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpMethod;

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
    void versaoRespondeEmTodoEndereco() throws Exception {
        for (String host : new String[] {"localhost", "admin.localhost", "painel.localhost", "nada.localhost"}) {
            em(host).get("/api/versao").andExpect(status().isOk()).andExpect(jsonPath("$.commit").value("local"));
        }
    }
}
