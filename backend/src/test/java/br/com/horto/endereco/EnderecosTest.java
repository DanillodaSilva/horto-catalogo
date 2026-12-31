package br.com.horto.endereco;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.ObjectProvider;

class EnderecosTest extends BaseApi {

    @Autowired
    private ObjectProvider<HostDeDesenvolvimento> hostDeDesenvolvimento;

    @Autowired
    private EnderecoPermitidoEndpoint endpoint;

    @Autowired
    private ConferenciaDeDominios conferencia;

    @Test
    void slugAbreALojaCertaEmQualquerCaixaEComPorta() throws Exception {
        Horto horto = criarHorto(admin());
        for (String host : List.of(horto.host(), horto.host().toUpperCase(), horto.host() + ":5181",
                horto.host() + ".")) {
            em(host).get("/").andExpect(status().isOk())
                    .andExpect(content().string(containsString("content=\"LOJA\"")))
                    .andExpect(content().string(containsString("Horto " + horto.slug())));
        }
    }

    @ParameterizedTest
    @CsvSource({"localhost,NEUTRO,200", "www.localhost,NEUTRO,200", "admin.localhost,ADMIN,200",
            "PAINEL.localhost,PAINEL,200", "naoexiste.localhost,DESCONHECIDO,404", "api.localhost,DESCONHECIDO,404",
            "dev.localhost,DESCONHECIDO,404", "outro.exemplo.com,DESCONHECIDO,404", "127.0.0.1,DESCONHECIDO,404",
            "[::1]:80,DESCONHECIDO,404", "a_b.localhost,DESCONHECIDO,404", "x.admin.localhost,DESCONHECIDO,404"})
    void cadaEnderecoTemSeuContexto(String host, String contexto, int codigo) throws Exception {
        em(host).get("/").andExpect(status().is(codigo))
                .andExpect(content().string(containsString("content=\"" + contexto + "\"")));
    }

    @Test
    void enderecoDesconhecidoNaoCitaOSistema() throws Exception {
        em("naoexiste.localhost").get("/qualquer").andExpect(status().isNotFound())
                .andExpect(content().string(not(containsString("Horto"))))
                .andExpect(header().string("X-Robots-Tag", "noindex"));
    }

    @Test
    void wwwDoSlugNaoExiste() throws Exception {
        em("www." + criarHorto(admin()).host()).get("/").andExpect(status().isNotFound());
    }

    @Test
    void cabecalhosDeOutroHostSaoIgnoradosForaDoDev() throws Exception {
        Horto horto = criarHorto(admin());
        mvc.perform(get("/").header("Host", "localhost").header("X-Dev-Host", horto.slug())
                        .header("X-Forwarded-Host", horto.host()))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("content=\"NEUTRO\"")));
        mvc.perform(get("/api/acesso/eu").header("Host", horto.host()).header("X-Dev-Host", "admin"))
                .andExpect(status().isNotFound());
        assertThat(hostDeDesenvolvimento.getIfAvailable()).isNull();
    }

    @Test
    void dominioPendenteNaoAbreEAtivoViraOficial() throws Exception {
        Navegador admin = admin();
        Horto horto = criarHorto(admin);
        String dominio = horto.slug() + ".exemplo.com";
        admin.put("/api/admin/hortos/" + horto.id() + "/dominio", Map.of("dominio", dominio))
                .andExpect(status().isOk());
        em(dominio).get("/").andExpect(status().isNotFound());
        em(horto.host()).get("/").andExpect(status().isOk());

        when(dns.consultar(anyString())).thenReturn(new RespostaDns(true, List.of("127.0.0.1"), List.of()));
        admin.post("/api/admin/hortos/" + horto.id() + "/dominio/verificar", null)
                .andExpect(jsonPath("$.endereco").value("http://" + dominio + ":5181"));

        em(dominio).get("/").andExpect(status().isOk())
                .andExpect(content().string(containsString("href=\"http://" + dominio + ":5181/\"")));
        for (String antigo : List.of(horto.host(), "www." + dominio)) {
            em(antigo).get("/p/12?origem=insta&x=%20").andExpect(status().is(308))
                    .andExpect(header().string("Location", "http://" + dominio + ":5181/p/12?origem=insta&x=%20"))
                    .andExpect(header().string("Cache-Control", "no-store"));
            em(antigo).get("/midia/inexistente/grande").andExpect(status().isNotFound());
            em(antigo).get("/api/versao").andExpect(status().isOk());
        }

        admin.delete("/api/admin/hortos/" + horto.id() + "/dominio").andExpect(status().isOk())
                .andExpect(jsonPath("$.dominio").doesNotExist())
                .andExpect(jsonPath("$.endereco").value("http://" + horto.host() + ":5181"));
        em(horto.host()).get("/").andExpect(status().isOk());
        em(dominio).get("/").andExpect(status().isNotFound());
    }

    @Test
    void dominioQueDeixaDeApontarParaCaVoltaAPendente() throws Exception {
        RespostaDns certo = new RespostaDns(true, List.of("127.0.0.1"), List.of());
        RespostaDns deOutro = new RespostaDns(true, List.of("192.0.2.9"), List.of());
        RespostaDns semRegistro = new RespostaDns(true, List.of(), List.of());
        Navegador admin = admin();
        Horto horto = criarHorto(admin);
        String rota = "/api/admin/hortos/" + horto.id() + "/dominio";
        String dominio = horto.slug() + ".exemplo.com";
        admin.put(rota, Map.of("dominio", dominio)).andExpect(status().isOk());
        when(dns.consultar(anyString())).thenReturn(certo);
        admin.post(rota + "/verificar", null).andExpect(jsonPath("$.dominio.status").value("ATIVO"));

        // A resposta certa zera; a falta de resposta não conta nem zera.
        for (RespostaDns resposta : List.of(deOutro, semRegistro, certo, deOutro, RespostaDns.SEM_RESPOSTA,
                RespostaDns.SEM_RESPOSTA, semRegistro)) {
            when(dns.consultar(anyString())).thenReturn(resposta);
            conferencia.conferir();
        }
        // "Verificar agora" informa, mas não conta como conferência diária.
        when(dns.consultar(anyString())).thenReturn(deOutro);
        admin.post(rota + "/verificar", null).andExpect(jsonPath("$.dominio.status").value("ATIVO"));
        em(horto.host()).get("/").andExpect(status().is(308));
        em(dominio).get("/").andExpect(status().isOk());

        conferencia.conferir();

        em(horto.host()).get("/").andExpect(status().isOk());
        em(dominio).get("/").andExpect(status().isNotFound());
        admin.get("/api/admin/hortos/" + horto.id()).andExpect(jsonPath("$.dominio.dominio").value(dominio))
                .andExpect(jsonPath("$.dominio.status").value("PENDENTE"))
                .andExpect(jsonPath("$.dominio.verificadoEm").isEmpty());

        // Reativado ou trocado, a contagem recomeça.
        when(dns.consultar(anyString())).thenReturn(certo);
        admin.post(rota + "/verificar", null).andExpect(jsonPath("$.dominio.status").value("ATIVO"));
        when(dns.consultar(anyString())).thenReturn(deOutro);
        conferencia.conferir();
        conferencia.conferir();
        admin.put(rota, Map.of("dominio", "novo-" + dominio)).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select conferencias_erradas from loja_dominio where loja_id = ?",
                Integer.class, horto.id())).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {"localhost", "www.localhost", "admin.localhost", "painel.localhost"})
    void proxyPodePedirCertificadoDosEnderecosDoSistema(String host) {
        assertThat(endpoint.conferir(host).getStatus()).isEqualTo(200);
    }

    @Test
    void proxySoRecebeSimParaLojaOuDominioCadastrado() throws Exception {
        Navegador admin = admin();
        Horto horto = criarHorto(admin);
        String dominio = horto.slug() + ".exemplo.com";
        admin.put("/api/admin/hortos/" + horto.id() + "/dominio", Map.of("dominio", dominio));
        admin.put("/api/admin/hortos/" + horto.id() + "/status", Map.of("status", "PAUSADA"));
        assertThat(List.of(horto.host(), dominio, "www." + dominio))
                .allMatch(host -> endpoint.conferir(host).getStatus() == 200);
        assertThat(List.of("outro.exemplo.com", "naoexiste.localhost", "api.localhost", "www." + horto.host(), ""))
                .allMatch(host -> endpoint.conferir(host).getStatus() == 404);
        assertThat(endpoint.conferir(null).getStatus()).isEqualTo(404);
    }
}
