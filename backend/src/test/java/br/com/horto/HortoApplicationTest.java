package br.com.horto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.TimeZone;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;

class HortoApplicationTest extends BaseIntegracao {

    @Autowired
    private JdbcTemplate jdbc;

    @Value("${DB_USUARIO}")
    private String usuario;

    @Value("${DB_SENHA}")
    private String senha;

    @Test
    void sobeComMysqlRealEmUtc() {
        assertThat(TimeZone.getDefault().getID()).isEqualTo("UTC");
        assertThat(jdbc.queryForObject("select version()", String.class)).startsWith("8.4");
        assertThat(jdbc.queryForObject("select timestampdiff(minute, utc_timestamp(), now())", Integer.class))
                .isZero();
        assertThat(jdbc.queryForObject("select @@character_set_database", String.class)).isEqualTo("utf8mb4");
    }

    @Test
    void faltaDeVariavelTemMensagemClaraSemValores() {
        MockEnvironment ambiente = completo().withProperty("DB_SENHA", " ");
        assertThatThrownBy(() -> HortoApplication.conferirAmbiente(ambiente))
                .hasMessageContaining("DB_SENHA")
                .hasMessageNotContaining("DB_URL");
    }

    @Test
    void demoExigeSenhaPropria() {
        MockEnvironment ambiente = completo();
        ambiente.setActiveProfiles("dev", "demo");
        assertThatThrownBy(() -> HortoApplication.conferirAmbiente(ambiente)).hasMessageContaining("DEMO_SENHA");
    }

    @Test
    void prodNaoSobeComDevNemDemo() {
        for (String outro : new String[] {"dev", "demo"}) {
            MockEnvironment ambiente = completo();
            ambiente.setActiveProfiles("prod", outro);
            assertThatThrownBy(() -> HortoApplication.conferirAmbiente(ambiente)).hasMessageContaining("prod");
        }
    }

    @Test
    void prodRecusaSenhaCurtaSemMostrarOValor() {
        for (String nome : new String[] {"DB_SENHA", "ADMIN_SENHA_INICIAL"}) {
            MockEnvironment ambiente = producao().withProperty(nome, "dezenove-letras-aqu");
            assertThatThrownBy(() -> HortoApplication.conferirAmbiente(ambiente))
                    .hasMessageContaining(nome)
                    .hasMessageNotContaining("dezenove");
        }
    }

    @Test
    void prodRecusaDominioLocalOuIp() {
        for (String dominio : new String[] {"localhost", "horto.localhost", "HORTO.LOCAL", "servidor", "horto.test",
                "127.0.0.1", "203.0.113.10", "[::1]", "https://horto.com.br", "horto.com.br:443", "horto.com.br."}) {
            MockEnvironment ambiente = producao().withProperty("DOMINIO_BASE", dominio);
            assertThatThrownBy(() -> HortoApplication.conferirAmbiente(ambiente))
                    .as(dominio).hasMessageContaining("DOMINIO_BASE");
        }
    }

    @Test
    void prodCompletoPassa() {
        assertThatCode(() -> HortoApplication.conferirAmbiente(producao())).doesNotThrowAnyException();
    }

    @Test
    void migrarEPendentesTerminamSozinhos() {
        String url = jdbc.execute((ConnectionCallback<String>) conexao -> conexao.getMetaData().getURL());
        String[] banco = {"--DB_URL=" + url, "--DB_USUARIO=" + usuario, "--DB_SENHA=" + senha,
                "--spring.profiles.active=prod", "--spring.flyway.enabled=true"};
        for (String acao : new String[] {"migrar", "pendentes"}) {
            String[] argumentos = Stream.concat(Stream.of(acao), Stream.of(banco)).toArray(String[]::new);
            assertThatCode(() -> HortoApplication.executarMigrations(argumentos)).doesNotThrowAnyException();
        }
    }

    @Test
    void ambienteCompletoPassa() {
        assertThatCode(() -> HortoApplication.conferirAmbiente(completo())).doesNotThrowAnyException();
    }

    private static MockEnvironment producao() {
        MockEnvironment ambiente = completo()
                .withProperty("DB_SENHA", "senha-de-vinte-letra")
                .withProperty("ADMIN_SENHA_INICIAL", "senha-de-vinte-letra")
                .withProperty("DOMINIO_BASE", "horto.example.com");
        ambiente.setActiveProfiles("prod");
        return ambiente;
    }

    private static MockEnvironment completo() {
        MockEnvironment ambiente = new MockEnvironment();
        for (String nome : new String[] {"DB_URL", "DB_USUARIO", "DB_SENHA",
                "ADMIN_EMAIL", "ADMIN_SENHA_INICIAL", "DOMINIO_BASE", "IP_PUBLICO", "MIDIA_PASTA"}) {
            ambiente.setProperty(nome, "x");
        }
        return ambiente;
    }
}
