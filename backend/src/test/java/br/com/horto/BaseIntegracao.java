package br.com.horto;

import java.util.UUID;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.mysql.MySQLContainer;

/**
 * Base dos testes com MySQL real. O contêiner sobe uma vez por JVM e é removido no fim pelo
 * Testcontainers. As senhas são geradas a cada execução.
 */
@SpringBootTest
@AutoConfigureMockMvc
public abstract class BaseIntegracao {

    protected static final String ADMIN_EMAIL = "admin@horto.test";
    protected static final String ADMIN_SENHA = senhaAleatoria();
    protected static final String DEMO_SENHA = senhaAleatoria();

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
        registro.add("app.url.esquema", () -> "http");
        registro.add("app.url.porta", () -> "5181");
        registro.add("management.server.port", () -> "0");
        registro.add("spring.datasource.hikari.maximum-pool-size", () -> "5");
    }

    private static String senhaAleatoria() {
        return "T1-" + UUID.randomUUID();
    }
}
