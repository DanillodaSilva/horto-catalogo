package br.com.horto.endereco;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.horto.comum.PropriedadesApp;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mock.web.MockHttpServletRequest;

class HostDeDesenvolvimentoTest {

    private final ApplicationContextRunner contexto = new ApplicationContextRunner()
            .withBean(PropriedadesApp.class,
                    () -> new PropriedadesApp("Teste", "local", "localhost", "127.0.0.1", "target", null))
            .withUserConfiguration(HostDeDesenvolvimento.class);

    @Test
    void soExisteNoPerfilDev() {
        contexto.withPropertyValues("spring.profiles.active=prod")
                .run(c -> assertThat(c).doesNotHaveBean(HostDeDesenvolvimento.class));
        contexto.withPropertyValues("spring.profiles.active=dev").run(c -> {
            MockHttpServletRequest requisicao = new MockHttpServletRequest();
            assertThat(c.getBean(HostDeDesenvolvimento.class).de(requisicao)).isNull();
            requisicao.addHeader("X-Dev-Host", "painel");
            assertThat(c.getBean(HostDeDesenvolvimento.class).de(requisicao)).isEqualTo("painel.localhost");
        });
    }
}
