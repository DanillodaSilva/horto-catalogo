package br.com.horto.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.LongStream;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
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

/** Em um banco próprio, que começa sem lojas: a primeira carga já rodou quando o teste começa. */
@ActiveProfiles("demo")
@DirtiesContext
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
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
    @Order(1)
    void criaOsSeisHortosUmaVezSo(CapturedOutput saida) throws Exception {
        JsonNode original = json.readTree(getClass().getResourceAsStream("/db/demo/hortos.json")).get("hortos");
        Navegador admin = admin();
        int pedidosNoArquivo = original.valueStream().mapToInt(horto -> horto.get("pedidos").size()).sum();
        admin.get("/api/admin/hortos").andExpect(jsonPath("$.hortos", hasSize(6)))
                .andExpect(jsonPath("$.resumo.pedidosRecebidos").value(pedidosNoArquivo));
        assertThat(original.valueStream().map(horto -> horto.at("/visual/modelo").asString()).toList())
                .containsExactlyInAnyOrder("PETALA", "MATA", "CORES", "TRACO", "NOITE", "RODA");

        for (JsonNode horto : original) {
            JsonNode loja = ler(em(horto.at("/slug").asString() + ".localhost").get("/api/publico/loja")
                    .andExpect(status().isOk()));
            assertThat(loja.at("/visual/modelo")).isEqualTo(horto.at("/visual/modelo"));
            assertThat(loja.at("/visual/cores")).isEqualTo(horto.at("/visual/cores"));
            assertThat(loja.at("/visual/capaId").asString()).hasSize(22);
            assertThat(campos(loja.get("produtos"), "nome")).isEqualTo(campos(horto.get("produtos"), "nome"));
            for (String campo : new String[] {"categoria", "precoCentavos", "ocasioes", "luz", "cor"}) {
                assertThat(loja.get("produtos").valueStream().map(p -> p.get(campo)).toList()).as(campo)
                        .isEqualTo(horto.get("produtos").valueStream().map(p -> p.get(campo)).toList());
            }
            assertThat(loja.at("/visual/sobre")).isEqualTo(horto.at("/visual/sobre"));
            assertThat(loja.at("/clube/tamanhos")).isEqualTo(horto.at("/clube/tamanhos"));
            assertThat(loja.at("/clube/descontoSemanal").asInt()).isEqualTo(10);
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
                .andExpect(jsonPath("$.resumo.valorVendidoCentavos").value(14900))
                .andExpect(jsonPath("$.pedidos[*].numero", contains(4, 3, 2, 1)))
                .andExpect(jsonPath("$.pedidos[0].clube.centavos").value(42840));
        // Novo é só o que chegou hoje e espera resposta: no máximo um por horto.
        flor.get("/api/painel/pedidos/novos").andExpect(jsonPath("$.naoVistos").value(1))
                .andExpect(jsonPath("$.pedidos[*].numero", contains(4)))
                .andExpect(jsonPath("$.pedidos[0].resumo").value("Assinatura médio, toda semana"));
        entrar("painel.localhost", "vale@exemplo.com", DEMO_SENHA).get("/api/painel/pedidos/novos")
                .andExpect(jsonPath("$.naoVistos").value(0));
        assertThat(jdbc.queryForObject("select count(*) from pedido where visto_em is null", Integer.class))
                .isEqualTo(5);
        assertThat(jdbc.queryForList("select status from loja_dominio", String.class)).containsExactly("PENDENTE");

        List<Object> antes = retrato();
        carga.run(null);
        assertThat(retrato()).isEqualTo(antes);
        assertThat(saida.getAll()).doesNotContain(DEMO_SENHA);
    }

    /** Como o banco de quem já usava a demonstração fica logo depois da migration. */
    @Test
    @Order(2)
    void vesteOAntigoUmaVezCriaSoOQueFaltaENaoTocaEmMaisNada() throws Exception {
        Navegador admin = admin();
        long flor = id("flordeexemplo");
        voltarAoEstadoDaMigration(flor);
        jdbc.update("update produto set nome = 'Produto do dono' where loja_id = ? and nome = 'Buquê azul'", flor);
        jdbc.update("update produto set preco_centavos = 777 where loja_id = ? and nome = 'Lírio amarelo'", flor);
        Horto alheio = criarHorto(admin);
        voltarAoEstadoDaMigration(alheio.id());
        // Quem tem o endereço de um horto novo com as mesmas marcas também fica de fora.
        voltarAoEstadoDaMigration(id("donagira"));
        // Falta um horto: o dele mudou de endereço.
        jdbc.update("update loja set slug = 'linhaantiga' where slug = 'linhaecaule'");
        jdbc.update("update usuario set email = 'antiga@exemplo.com' where email = 'linha@exemplo.com'");
        List<Object> dosOutros = retratoSem(flor);

        carga.run(null);

        long nova = id("linhaecaule");
        assertThat(retratoSem(flor, nova)).isEqualTo(dosOutros);
        JsonNode loja = ler(em("flordeexemplo.localhost").get("/api/publico/loja").andExpect(status().isOk()));
        assertThat(loja.at("/visual/modelo").asString()).isEqualTo("CORES");
        assertThat(loja.at("/visual/cores/abertura").asString()).isEqualTo("#ffc62e");
        assertThat(loja.at("/visual/frase").asString()).isEqualTo("Que cor tem o seu dia?");
        assertThat(loja.at("/clube/tamanhos")).hasSize(3);
        assertThat(campos(loja.get("produtos"), "nome")).hasSize(10).doesNotHaveDuplicates()
                .contains("Produto do dono", "Buquê azul");
        assertThat(jdbc.queryForObject("select preco_centavos from produto where loja_id = ? "
                + "and nome = 'Lírio amarelo'", Long.class, flor)).isEqualTo(777);
        em("linhaecaule.localhost").get("/api/publico/loja").andExpect(status().isOk())
                .andExpect(jsonPath("$.produtos", hasSize(8)));

        // Depois disso, o que for mudado na administração e no painel fica, até a abertura da cor do texto.
        jdbc.update("update loja_visual set modelo = 'RODA', cor_abertura = cor_texto, frase = 'Minha' "
                + "where loja_id = ?", flor);
        jdbc.update("update clube set ativo = false where loja_id = ?", flor);
        List<Object> editado = retrato();
        carga.run(null);
        assertThat(retrato()).isEqualTo(editado);
    }

    private void voltarAoEstadoDaMigration(long lojaId) {
        jdbc.update("delete from clube_tamanho where loja_id = ?", lojaId);
        jdbc.update("delete from clube where loja_id = ?", lojaId);
        jdbc.update("update loja_visual set modelo = 'PETALA', cor_abertura = cor_texto, frase = 'Antiga' "
                + "where loja_id = ?", lojaId);
    }

    private long id(String slug) {
        return jdbc.queryForObject("select id from loja where slug = ?", Long.class, slug);
    }

    /** Tudo o que a carga poderia mudar, menos das lojas dadas. */
    private List<Object> retratoSem(long... lojas) {
        String fora = LongStream.of(lojas).mapToObj(String::valueOf).collect(Collectors.joining(",", "(", ")"))
                .replace("()", "(0)");
        List<Object> linhas = new ArrayList<>(jdbc.queryForList("select * from loja where id not in " + fora
                + " order by id"));
        for (String tabela : new String[] {"loja_visual", "loja_dominio", "usuario", "clube", "clube_tamanho",
                "produto", "midia", "pedido"}) {
            linhas.addAll(jdbc.queryForList("select * from " + tabela + " where loja_id is not null and loja_id "
                    + "not in " + fora + " order by 1, 2"));
        }
        return linhas;
    }

    private List<Object> retrato() {
        return retratoSem();
    }

    private static List<String> campos(JsonNode lista, String campo) {
        return lista.valueStream().map(item -> item.get(campo).asString("")).toList();
    }
}
