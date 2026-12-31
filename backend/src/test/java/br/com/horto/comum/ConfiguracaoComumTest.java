package br.com.horto.comum;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.horto.comum.PropriedadesMercadoPago.Modo;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.autoconfigure.task.TaskSchedulingAutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.mail.autoconfigure.MailHealthContributorAutoConfiguration;
import org.springframework.boot.mail.autoconfigure.MailSenderAutoConfiguration;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.assertj.AssertableApplicationContext;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.scheduling.annotation.ScheduledAnnotationBeanPostProcessor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;

/** O application.yml de verdade, sem banco. */
class ConfiguracaoComumTest {

    private static final String[] VARIAVEIS = {"MP_MODO", "MP_ACCESS_TOKEN", "MP_WEBHOOK_SEGREDO", "MP_URL",
            "EMAIL_HOST", "EMAIL_PORTA", "EMAIL_USUARIO", "EMAIL_SENHA", "EMAIL_REMETENTE"};

    @Configuration(proxyBeanMethods = false)
    @EnableConfigurationProperties({PropriedadesMercadoPago.class, PropriedadesEmail.class})
    static class Propriedades {}

    @Test
    void semVariavelNovaSobeComTudoDesligado() {
        rodar(ConfiguracaoComumTest::tudoDesligado);
    }

    /** É como o Compose entrega a variável que falta no .env. */
    @Test
    void variavelVaziaValeComoAusente() {
        String[] vazias = new String[VARIAVEIS.length];
        for (int i = 0; i < vazias.length; i++) {
            vazias[i] = VARIAVEIS[i] + "=";
        }
        rodar(ConfiguracaoComumTest::tudoDesligado, vazias);
    }

    private static void tudoDesligado(AssertableApplicationContext contexto) {
        assertThat(contexto).hasNotFailed().doesNotHaveBean("mailHealthContributor");
        PropriedadesMercadoPago mercadoPago = contexto.getBean(PropriedadesMercadoPago.class);
        assertThat(mercadoPago).isEqualTo(new PropriedadesMercadoPago(Modo.DESLIGADO, "", "",
                "https://api.mercadopago.com"));
        assertThat(mercadoPago.ligado()).isFalse();
        assertThat(contexto.getBean(PropriedadesEmail.class).ligado()).isFalse();
        assertThat(contexto.getEnvironment().getProperty("app.planos.disponiveis")).isEqualTo("BASICO");
    }

    @Test
    void variaveisChegamSemMostrarSegredo() {
        rodar(contexto -> {
            PropriedadesMercadoPago mercadoPago = contexto.getBean(PropriedadesMercadoPago.class);
            assertThat(mercadoPago).isEqualTo(new PropriedadesMercadoPago(Modo.REAL, "token-falso", "segredo-falso",
                    "http://127.0.0.1:1"));
            assertThat(mercadoPago.ligado()).isTrue();
            assertThat(mercadoPago.toString()).contains("REAL").doesNotContain("token-falso", "segredo-falso");
            PropriedadesEmail email = contexto.getBean(PropriedadesEmail.class);
            assertThat(email.ligado()).isTrue();
            assertThat(email.remetente()).isEqualTo("avisos@horto.test");
            assertThat(contexto).doesNotHaveBean("mailHealthContributor");
            JavaMailSenderImpl correio = contexto.getBean(JavaMailSenderImpl.class);
            assertThat(correio.getHost()).isEqualTo("127.0.0.1");
            assertThat(correio.getPort()).isEqualTo(1025);
            assertThat(correio.getUsername()).isEqualTo("usuario");
            assertThat(correio.getPassword()).isEqualTo("senha-falsa");
            assertThat(correio.getJavaMailProperties()).containsEntry("mail.smtp.connectiontimeout", "10000")
                    .containsEntry("mail.smtp.timeout", "15000").containsEntry("mail.smtp.writetimeout", "15000")
                    .containsEntry("mail.smtp.starttls.enable", "true")
                    .doesNotContainKey("mail.smtp.starttls.required");
        }, "MP_MODO=REAL", "MP_ACCESS_TOKEN=token-falso", "MP_WEBHOOK_SEGREDO=segredo-falso",
                "MP_URL=http://127.0.0.1:1", "EMAIL_HOST=127.0.0.1", "EMAIL_PORTA=1025", "EMAIL_USUARIO=usuario",
                "EMAIL_SENHA=senha-falsa", "EMAIL_REMETENTE=avisos@horto.test");
    }

    @Test
    void emProducaoOEmailExigeConexaoProtegida() {
        rodar(contexto -> assertThat(contexto.getBean(JavaMailSenderImpl.class).getJavaMailProperties())
                .containsEntry("mail.smtp.starttls.required", "true")
                .containsEntry("mail.smtp.timeout", "15000"), "spring.profiles.active=prod", "EMAIL_HOST=127.0.0.1");
    }

    @Test
    void emailSemRemetenteOuSemServidorFicaDesligado() {
        assertThat(new PropriedadesEmail("127.0.0.1", " ").ligado()).isFalse();
        assertThat(new PropriedadesEmail(null, "avisos@horto.test").ligado()).isFalse();
    }

    @Test
    void tarefasRodamDeTresEmTresESoSeLigadas() {
        rodar(contexto -> {
            assertThat(contexto).hasSingleBean(ScheduledAnnotationBeanPostProcessor.class);
            assertThat(contexto.getBean(ThreadPoolTaskScheduler.class).getScheduledThreadPoolExecutor()
                    .getCorePoolSize()).isEqualTo(3);
        });
        rodar(contexto -> assertThat(contexto).doesNotHaveBean(ScheduledAnnotationBeanPostProcessor.class),
                "app.tarefas.ligadas=false");
    }

    private static void rodar(Consumer<AssertableApplicationContext> conferir, String... propriedades) {
        new ApplicationContextRunner()
                .withPropertyValues(propriedades)
                .withInitializer(new ConfigDataApplicationContextInitializer())
                .withConfiguration(AutoConfigurations.of(MailSenderAutoConfiguration.class,
                        MailHealthContributorAutoConfiguration.class, TaskSchedulingAutoConfiguration.class))
                .withUserConfiguration(ConfiguracaoComum.class, Propriedades.class)
                .run(conferir::accept);
    }
}
