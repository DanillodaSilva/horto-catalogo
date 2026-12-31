package br.com.horto;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.core.WireMockConfiguration;
import java.time.Clock;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.convention.TestBean;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.mysql.MySQLContainer;

/**
 * Base dos testes com MySQL real. O contêiner sobe uma vez por JVM e é removido no fim pelo
 * Testcontainers. As senhas são geradas a cada execução. Nada sai do computador: o Mercado Pago é um WireMock, o
 * e-mail é falso e nenhuma tarefa agendada roda sozinha.
 */
@SpringBootTest
@AutoConfigureMockMvc
public abstract class BaseIntegracao {

    protected static final String ADMIN_EMAIL = "admin@horto.test";
    protected static final String ADMIN_SENHA = senhaAleatoria();
    protected static final String DEMO_SENHA = senhaAleatoria();
    /** Assina os avisos do Mercado Pago. */
    protected static final String MP_SEGREDO = senhaAleatoria();

    /** O relógio de todo o sistema. Volta ao normal depois de cada teste. */
    protected static final RelogioDeTeste RELOGIO = new RelogioDeTeste();

    /** Responde no lugar do Mercado Pago. As respostas combinadas somem depois de cada teste. */
    protected static final WireMockServer MERCADO_PAGO = new WireMockServer(
            WireMockConfiguration.options().bindAddress("127.0.0.1").dynamicPort());

    private static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.4.11")
            .withDatabaseName("horto")
            .withUsername("horto")
            .withPassword(senhaAleatoria())
            .withCommand(
                    "--character-set-server=utf8mb4",
                    "--collation-server=utf8mb4_0900_ai_ci",
                    "--default-time-zone=+00:00",
                    "--innodb-buffer-pool-size=64M",
                    "--performance-schema=OFF",
                    "--max-connections=40")
            .withCreateContainerCmdModifier(cmd -> cmd.getHostConfig().withMemory(512L * 1024 * 1024));

    static {
        MYSQL.start();
        MERCADO_PAGO.start();
    }

    @MockitoBean
    protected JavaMailSender correio;

    @TestBean(name = "clock", methodName = "relogioDosTestes")
    private Clock clock;

    static Clock relogioDosTestes() {
        return RELOGIO;
    }

    @AfterEach
    void voltarAoNormal() {
        RELOGIO.soltar();
        MERCADO_PAGO.resetAll();
    }

    /**
     * Deixa planos, mensalidade, avisos e travas como depois da migration, só que sem assinatura nenhuma. Chamar no
     * {@code @BeforeEach} de quem usa essas tabelas: os outros testes não pagam por isso.
     */
    protected static void limparPlanos(JdbcTemplate jdbc) {
        jdbc.update("delete from aviso_email");
        jdbc.update("delete from notificacao_mp");
        jdbc.update("delete from cobranca");
        jdbc.update("delete from assinatura");
        jdbc.update("update trava_tarefa set dono = null, ate = '2000-01-01'");
        jdbc.update("update plano set versao = 0, "
                + "preco_centavos = case codigo when 'BASICO' then 9900 when 'VENDAS' then 19900 else 34900 end");
    }

    @DynamicPropertySource
    static void propriedades(DynamicPropertyRegistry registro) {
        registro.add("DB_URL", MYSQL::getJdbcUrl);
        registro.add("DB_USUARIO", MYSQL::getUsername);
        registro.add("DB_SENHA", MYSQL::getPassword);
        registro.add("DOMINIO_BASE", () -> "localhost");
        registro.add("IP_PUBLICO", () -> "127.0.0.1");
        registro.add("MIDIA_PASTA", () -> "target/midia-teste");
        registro.add("ADMIN_EMAIL", () -> ADMIN_EMAIL);
        registro.add("ADMIN_SENHA_INICIAL", () -> ADMIN_SENHA);
        registro.add("DEMO_SENHA", () -> DEMO_SENHA);
        registro.add("MP_MODO", () -> "REAL");
        registro.add("MP_ACCESS_TOKEN", () -> "token-falso");
        registro.add("MP_WEBHOOK_SEGREDO", () -> MP_SEGREDO);
        registro.add("MP_URL", () -> "http://127.0.0.1:" + MERCADO_PAGO.port());
        registro.add("EMAIL_HOST", () -> "127.0.0.1");
        registro.add("EMAIL_REMETENTE", () -> "avisos@horto.test");
        registro.add("app.tarefas.ligadas", () -> "false");
        registro.add("app.url.esquema", () -> "http");
        registro.add("app.url.porta", () -> "5181");
        registro.add("management.server.port", () -> "0");
        registro.add("spring.datasource.hikari.maximum-pool-size", () -> "5");
    }

    private static String senhaAleatoria() {
        return "T1-" + UUID.randomUUID();
    }
}
