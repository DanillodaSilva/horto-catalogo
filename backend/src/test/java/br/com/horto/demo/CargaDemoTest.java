package br.com.horto.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.mysql.MySQLContainer;
import tools.jackson.databind.JsonNode;

/** Em um banco próprio: a carga só roda sem lojas, e o dos outros testes já tem várias. */
@ActiveProfiles("demo")
@DirtiesContext
@ExtendWith(OutputCaptureExtension.class)
class CargaDemoTest extends BaseApi {

    private static final MySQLContainer VAZIO = new MySQLContainer("mysql:8.4.11")
            .withDatabaseName("demo")
            .withUsername("demo")
            .withPassword("T1-" + UUID.randomUUID())
            .withCommand("--innodb-buffer-pool-size=64M", "--performance-schema=OFF",
                    "--default-time-zone=+00:00")
            .withCreateContainerCmdModifier(cmd -> cmd.getHostConfig().withMemory(512L * 1024 * 1024));

    static {
        VAZIO.start();
    }

    @DynamicPropertySource
    static void bancoProprio(DynamicPropertyRegistry registro) {
        registro.add("spring.datasource.url", VAZIO::getJdbcUrl);
        registro.add("spring.datasource.username", VAZIO::getUsername);
        registro.add("spring.datasource.password", VAZIO::getPassword);
    }

    @AfterAll
    static void parar() {
        VAZIO.stop();
    }

    @Autowired
    private CargaDemo carga;

    @Test
    void criaOsTresHortosUmaVezSo(CapturedOutput saida) throws Exception {
        JsonNode original = json.readTree(getClass().getResourceAsStream("/db/demo/hortos.json")).get("hortos");
        Navegador admin = admin();
        admin.get("/api/admin/hortos").andExpect(jsonPath("$.hortos", hasSize(original.size())))
                .andExpect(jsonPath("$.resumo.pedidosRecebidos").value(5));

        for (JsonNode horto : original) {
            JsonNode loja = ler(em(horto.at("/slug").asString() + ".localhost").get("/api/publico/loja")
                    .andExpect(status().isOk()));
            assertThat(loja.at("/visual/modelo")).isEqualTo(horto.at("/visual/modelo"));
            assertThat(loja.at("/visual/cores")).isEqualTo(horto.at("/visual/cores"));
            assertThat(loja.at("/visual/capaId").asString()).hasSize(22);
            assertThat(campos(loja.get("produtos"), "nome")).isEqualTo(campos(horto.get("produtos"), "nome"));
            assertThat(campos(loja.get("produtos"), "emFalta")).isEqualTo(campos(horto.get("produtos"), "emFalta"));
            assertThat(campos(loja.get("produtos"), "fotoId")).doesNotContain("").doesNotHaveDuplicates();

            // Entra direto, sem a tela de troca de senha.
            Navegador painel = entrar("painel.localhost", horto.at("/email").asString(), DEMO_SENHA);
            painel.get("/api/acesso/eu").andExpect(jsonPath("$.trocarSenha").value(false));
            JsonNode pedidos = ler(painel.get("/api/painel/pedidos").andExpect(status().isOk())).get("pedidos");
            assertThat(campos(pedidos, "status").reversed()).isEqualTo(campos(horto.get("pedidos"), "status"));
            assertThat(jdbc.queryForObject("select proximo_pedido from loja where slug = ?", Integer.class,
                    horto.at("/slug").asString())).isEqualTo(horto.get("pedidos").size() + 1);
        }

        Navegador flor = entrar("painel.localhost", "flor@exemplo.com", DEMO_SENHA);
        flor.get("/api/painel/pedidos").andExpect(jsonPath("$.resumo.vendidos").value(1))
                .andExpect(jsonPath("$.resumo.valorVendidoCentavos").value(9900))
                .andExpect(jsonPath("$.pedidos[*].numero", contains(3, 2, 1)));
        assertThat(jdbc.queryForList("select status from loja_dominio", String.class)).containsExactly("PENDENTE");

        carga.run(null);
        assertThat(jdbc.queryForObject("select count(*) from loja", Integer.class)).isEqualTo(original.size());
        assertThat(saida.getAll()).doesNotContain(DEMO_SENHA);
    }

    private static List<String> campos(JsonNode lista, String campo) {
        return lista.valueStream().map(item -> item.get(campo).asString("")).toList();
    }
}
