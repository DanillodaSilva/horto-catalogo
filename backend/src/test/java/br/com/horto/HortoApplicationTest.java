package br.com.horto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.horto.comum.PropriedadesMercadoPago;
import br.com.horto.comum.PropriedadesMercadoPago.Modo;
import br.com.horto.comum.tempo.Relogio;
import java.net.URI;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.TimeZone;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationContext;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.scheduling.annotation.ScheduledAnnotationBeanPostProcessor;
import org.springframework.transaction.annotation.Transactional;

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

    /** A base dos testes nunca pode falar com o Mercado Pago de verdade nem rodar tarefa por conta própria. */
    @Test
    void testesNaoSaemDoComputador(@Autowired PropriedadesMercadoPago mercadoPago,
            @Autowired ApplicationContext contexto) {
        assertThat(mercadoPago.modo()).isEqualTo(Modo.REAL);
        assertThat(URI.create(mercadoPago.url()).getHost()).isEqualTo("127.0.0.1");
        assertThat(contexto.getBeanNamesForType(ScheduledAnnotationBeanPostProcessor.class)).isEmpty();
    }

    @Test
    void relogioDosTestesMandaNoSistema(@Autowired Relogio relogio) {
        RELOGIO.parar("2027-02-04T02:59:59Z");
        assertThat(relogio.hoje()).isEqualTo(LocalDate.of(2027, 2, 3));
        RELOGIO.soltar();
        assertThat(relogio.agora()).isBetween(Instant.now().minusSeconds(60), Instant.now());
    }

    @Test
    @Transactional
    void limparPlanosVoltaAoComeco() {
        jdbc.update("insert into loja (slug, nome, whatsapp, criada_em) "
                + "values ('limpezadeplanos', 'Loja', '5500900000009', utc_timestamp(6))");
        long loja = jdbc.queryForObject("select last_insert_id()", Long.class);
        jdbc.update("insert into assinatura (loja_id, plano, preco_centavos, status, proximo_vencimento) "
                + "values (?, 'BASICO', 9900, 'EM_DIA', '2027-02-04')", loja);
        jdbc.update("insert into cobranca (loja_id, competencia, valor_centavos, vencimento, criada_em) "
                + "values (?, '2027-02', 9900, '2027-02-04', utc_timestamp(6))", loja);
        jdbc.update("insert into aviso_email (loja_id, tipo, chave, destino, proxima_em, vence_em, criado_em) values "
                + "(?, 'T', 'limpeza', 'a@exemplo.com', utc_timestamp(6), utc_timestamp(6), utc_timestamp(6))", loja);
        jdbc.update("insert into notificacao_mp (mp_evento, tipo, recurso, recebida_em, proxima_em) "
                + "values ('limpeza', 'payment', '1', utc_timestamp(6), utc_timestamp(6))");
        jdbc.update("update plano set preco_centavos = 100, versao = 7");
        jdbc.update("update trava_tarefa set dono = 'x', ate = '2100-01-01'");

        limparPlanos(jdbc);

        for (String tabela : List.of("assinatura", "cobranca", "aviso_email", "notificacao_mp")) {
            assertThat(jdbc.queryForObject("select count(*) from " + tabela, Integer.class)).as(tabela).isZero();
        }
        assertThat(jdbc.queryForList("select concat(preco_centavos, ' ', versao) from plano order by codigo",
                String.class)).containsExactly("9900 0", "19900 0", "34900 0");
        assertThat(jdbc.queryForObject("select count(*) from trava_tarefa where dono is null and ate < now()",
                Integer.class)).isPositive()
                .isEqualTo(jdbc.queryForObject("select count(*) from trava_tarefa", Integer.class));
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
    void modoDoMercadoPagoDesconhecidoNaoSobe() {
        assertThatThrownBy(() -> HortoApplication.conferirAmbiente(completo().withProperty("MP_MODO", "LIGADO")))
                .hasMessage("MP_MODO precisa ser DESLIGADO, SIMULADO ou REAL.");
        for (String modo : new String[] {"", "DESLIGADO"}) {
            assertThatCode(() -> HortoApplication.conferirAmbiente(completo().withProperty("MP_MODO", modo)))
                    .as(modo).doesNotThrowAnyException();
        }
    }

    @Test
    void simuladorSoSobeComOPerfilDev() {
        for (String modo : new String[] {"SIMULADO", " simulado "}) {
            for (String perfis : new String[] {"", "demo", "prod"}) {
                assertThatThrownBy(() -> HortoApplication.conferirAmbiente(simulando(modo, perfis)))
                        .as(perfis).hasMessageContaining("MP_MODO=SIMULADO");
            }
            for (String perfis : new String[] {"dev", "dev,demo"}) {
                assertThatCode(() -> HortoApplication.conferirAmbiente(simulando(modo, perfis)))
                        .as(perfis).doesNotThrowAnyException();
            }
        }
        assertThatThrownBy(() -> HortoApplication.conferirAmbiente(simulando("SIMULADO", "prod,dev")))
                .hasMessageContaining("prod");
    }

    @Test
    void prodComCobrancaRecusaSegredoCurtoSemMostrarOValor() {
        for (String curto : new String[] {"s".repeat(31), " " + "s".repeat(31) + " "}) {
            assertThatThrownBy(() -> HortoApplication.conferirAmbiente(
                    cobrando(producao()).withProperty("MP_WEBHOOK_SEGREDO", curto)))
                    .hasMessageContaining("MP_WEBHOOK_SEGREDO").hasMessageNotContaining("sss");
        }
        assertThatCode(() -> HortoApplication.conferirAmbiente(
                cobrando(producao()).withProperty("MP_WEBHOOK_SEGREDO", "s".repeat(32)))).doesNotThrowAnyException();
    }

    @ParameterizedTest
    @ValueSource(strings = {"MP_ACCESS_TOKEN", "MP_WEBHOOK_SEGREDO", "EMAIL_HOST", "EMAIL_PORTA", "EMAIL_USUARIO",
            "EMAIL_SENHA", "EMAIL_REMETENTE"})
    void prodComCobrancaExigeTudoECitaSoONome(String nome) {
        assertThatThrownBy(() -> HortoApplication.conferirAmbiente(cobrando(producao()).withProperty(nome, " ")))
                .hasMessageContaining("sem valor: " + nome + ".")
                .hasMessageNotContaining("valor-falso");
    }

    /** A senha do e-mail vem de fora: não entra na regra das 20 letras. */
    @Test
    void prodComCobrancaCompletaPassa() {
        assertThatCode(() -> HortoApplication.conferirAmbiente(cobrando(producao()))).doesNotThrowAnyException();
        assertThatCode(() -> HortoApplication.conferirAmbiente(cobrando(producao())
                .withProperty("MP_URL", "https://api.mercadopago.com"))).doesNotThrowAnyException();
    }

    @Test
    void foraDeProdCobrancaRealSoExigeAsChavesDoMercadoPago() {
        MockEnvironment semEmail = completo().withProperty("MP_MODO", "REAL").withProperty("MP_ACCESS_TOKEN", "x");
        assertThatThrownBy(() -> HortoApplication.conferirAmbiente(semEmail))
                .hasMessageContaining("sem valor: MP_WEBHOOK_SEGREDO.");
        assertThatCode(() -> HortoApplication.conferirAmbiente(semEmail.withProperty("MP_WEBHOOK_SEGREDO", "x")))
                .doesNotThrowAnyException();
    }

    @Test
    void tokenSoVaiParaOMercadoPagoOuParaEsteComputador() {
        for (String url : new String[] {"http://api.mercadopago.com", "https://api.mercadopago.com.exemplo.com",
                "http://127.0.0.1@exemplo.com", "http://127.0.0.1:80@exemplo.com", "http://localhost.exemplo.com",
                "https://exemplo.com"}) {
            assertThatThrownBy(() -> HortoApplication.conferirAmbiente(cobrando(completo())
                    .withProperty("MP_URL", url))).as(url).hasMessageContaining("MP_URL");
        }
        for (String url : new String[] {"http://127.0.0.1:18080", "http://localhost:18080"}) {
            assertThatCode(() -> HortoApplication.conferirAmbiente(cobrando(completo()).withProperty("MP_URL", url)))
                    .as(url).doesNotThrowAnyException();
            assertThatThrownBy(() -> HortoApplication.conferirAmbiente(producao().withProperty("MP_URL", url)))
                    .as(url).hasMessageContaining("MP_URL");
        }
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

    private static MockEnvironment cobrando(MockEnvironment ambiente) {
        ambiente.setProperty("MP_MODO", "REAL");
        for (String nome : new String[] {"MP_ACCESS_TOKEN", "MP_WEBHOOK_SEGREDO", "EMAIL_HOST", "EMAIL_PORTA",
                "EMAIL_USUARIO", "EMAIL_SENHA", "EMAIL_REMETENTE"}) {
            ambiente.setProperty(nome, "valor-falso");
        }
        ambiente.setProperty("MP_WEBHOOK_SEGREDO", "valor-falso-com-mais-de-trinta-e-duas-letras");
        return ambiente;
    }

    private static MockEnvironment simulando(String modo, String perfis) {
        MockEnvironment ambiente = producao().withProperty("MP_MODO", modo).withProperty("DEMO_SENHA", "x");
        ambiente.setActiveProfiles(perfis.isEmpty() ? new String[0] : perfis.split(","));
        return ambiente;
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
