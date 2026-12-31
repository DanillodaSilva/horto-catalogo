package br.com.horto.seguranca;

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

class PausaTest extends BaseApi {

    @Test
    void pausarFechaTudoEReativarVoltaSemSessaoAntiga() throws Exception {
        Navegador admin = admin();
        Horto horto = criarHorto(admin);
        Navegador aberto = painel(horto);
        Navegador esquecido = entrar("painel.localhost", horto.email(), senhaNova(horto));
        em(horto.host()).get("/").andExpect(status().isOk());

        mudarStatus(admin, horto, "PAUSADA");

        Navegador loja = em(horto.host());
        loja.get("/p/1").andExpect(status().isServiceUnavailable())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(header().exists("Retry-After"))
                .andExpect(header().string("X-Robots-Tag", "noindex"))
                .andExpect(content().string(containsString("content=\"PAUSADA\"")))
                .andExpect(content().string(not(containsString(horto.slug()))));
        for (String caminho : new String[] {"/api/publico/loja", "/midia/x/grande", "/sitemap.xml"}) {
            loja.get(caminho).andExpect(status().isServiceUnavailable())
                    .andExpect(jsonPath("$.codigo").value("LOJA_INDISPONIVEL"))
                    .andExpect(header().string("Cache-Control", "no-store"));
        }
        loja.post("/api/publico/pedidos", Map.of()).andExpect(status().isServiceUnavailable());

        aberto.get("/api/painel/link").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigo").value("LOJA_SUSPENSA"));
        aberto.get("/api/painel/link").andExpect(status().isUnauthorized());

        Navegador novo = visitante("painel.localhost");
        novo.post("/api/acesso/entrar", Map.of("email", horto.email(), "senha", senhaNova(horto)))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.codigo").value("LOJA_SUSPENSA"));
        novo.get("/api/acesso/eu").andExpect(status().isUnauthorized());
        novo.post("/api/acesso/entrar", Map.of("email", horto.email(), "senha", "errada"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.codigo").value("CREDENCIAIS_INVALIDAS"));

        mudarStatus(admin, horto, "ATIVA");
        em(horto.host()).get("/").andExpect(status().isOk());
        esquecido.get("/api/acesso/eu").andExpect(status().isUnauthorized());
        entrar("painel.localhost", horto.email(), senhaNova(horto)).get("/api/painel/link")
                .andExpect(status().isOk());
    }

    private static void mudarStatus(Navegador admin, Horto horto, String status) throws Exception {
        admin.put("/api/admin/hortos/" + horto.id() + "/status", Map.of("status", status))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value(status));
    }
}
