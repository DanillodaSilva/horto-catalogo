package br.com.horto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.TimeZone;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;

class HortoApplicationTest extends BaseIntegracao {

    @Autowired
    private JdbcTemplate jdbc;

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
    void ambienteCompletoPassa() {
        assertThatCode(() -> HortoApplication.conferirAmbiente(completo())).doesNotThrowAnyException();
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
