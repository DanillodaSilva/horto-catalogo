package br.com.horto.seguranca;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.web.servlet.ResultActions;

/** O relógio do sistema é adiantado; o da biblioteca de sessão continua o de verdade. */
class LimiteDaSessaoTest extends BaseApi {

    private static final String NOVOS = "/api/painel/pedidos/novos";
    private static final String EU = "/api/acesso/eu";
    private static final Duration SETE_DIAS = Duration.ofDays(7);

    private static volatile Instant agora = Instant.now();

    @TestConfiguration(proxyBeanMethods = false)
    static class RelogioDoTeste {

        @Bean
        @Primary
        Clock clockAjustavel() {
            return new Clock() {
                @Override
                public ZoneId getZone() {
                    return ZoneOffset.UTC;
                }

                @Override
                public Clock withZone(ZoneId fuso) {
                    throw new UnsupportedOperationException();
                }

                @Override
                public Instant instant() {
                    return agora;
                }
            };
        }
    }

    private Instant inicio;
    private Horto horto;
    private Navegador painel;

    @BeforeEach
    void preparar() throws Exception {
        inicio = Instant.now();
        agora = inicio;
        horto = criarHorto(admin());
        painel = painel(horto);
    }

    @Test
    void consultarSemPararNaoPassaDeSeteDias() throws Exception {
        for (int hora = 0; hora < 7 * 24; hora += 4) {
            passar(Duration.ofHours(hora));
            painel.get(NOVOS).andExpect(status().isOk());
        }
        passar(SETE_DIAS.minusSeconds(1));
        painel.get(NOVOS).andExpect(status().isOk());
        assertThat(abertas()).isEqualTo(1);

        passar(SETE_DIAS);
        painel.get(NOVOS).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.codigo").value("NAO_AUTENTICADO"));
        assertThat(abertas()).isZero();
        painel.get(EU).andExpect(status().isUnauthorized());
        entrarDeNovo().andExpect(status().isOk());
        painel.get(NOVOS).andExpect(status().isOk());
    }

    @Test
    void vencidaValeComoSemEntrarTambemNoAcesso() throws Exception {
        Navegador copia = painel.copiarPara("painel.localhost");
        Navegador admin = admin();
        passar(SETE_DIAS);
        painel.get(EU).andExpect(status().isUnauthorized());
        assertThat(abertas()).isZero();
        admin.get("/api/admin/hortos").andExpect(status().isUnauthorized());
        // Entrar direto, com o cookie da sessão que já venceu.
        copia.post("/api/acesso/entrar", Map.of("email", horto.email(), "senha", senhaNova(horto)))
                .andExpect(status().isOk());
        copia.get(NOVOS).andExpect(status().isOk());
        assertThat(abertas()).isEqualTo(1);
    }

    @Test
    void trocarASenhaRecomecaAContagem() throws Exception {
        passar(Duration.ofDays(6));
        painel.put("/api/acesso/senha", Map.of("senhaAtual", senhaNova(horto), "senhaNova", "outra-" + horto.senha()))
                .andExpect(status().isOk());
        passar(Duration.ofDays(13).minusSeconds(1));
        painel.get(NOVOS).andExpect(status().isOk());
        passar(Duration.ofDays(13));
        painel.get(NOVOS).andExpect(status().isUnauthorized());
    }

    /** As que já estavam abertas quando o limite chegou não têm a hora da entrada. */
    @Test
    void semAHoraDaEntradaValeACriacao() throws Exception {
        assertThat(jdbc.update("delete a from SPRING_SESSION_ATTRIBUTES a join SPRING_SESSION s "
                + "on s.PRIMARY_ID = a.SESSION_PRIMARY_ID where s.PRINCIPAL_NAME = ? and a.ATTRIBUTE_NAME = ?",
                principal(), SessaoHttp.ENTROU_EM)).isEqualTo(1);
        painel.get(NOVOS).andExpect(status().isOk());
        criadaEm(inicio.minus(SETE_DIAS).plusSeconds(60));
        painel.get(NOVOS).andExpect(status().isOk());
        criadaEm(inicio.minus(SETE_DIAS));
        painel.get(NOVOS).andExpect(status().isUnauthorized());
        assertThat(abertas()).isZero();
    }

    @Test
    void oitoHorasSemUsoContinuamEncerrando() throws Exception {
        assertThat(jdbc.queryForObject("select MAX_INACTIVE_INTERVAL from SPRING_SESSION where PRINCIPAL_NAME = ?",
                Integer.class, principal())).isEqualTo(8 * 60 * 60);
        semUsoPor(Duration.ofHours(8).minusMinutes(1));
        painel.get(NOVOS).andExpect(status().isOk());
        semUsoPor(Duration.ofHours(8).plusMinutes(1));
        painel.get(NOVOS).andExpect(status().isUnauthorized());
    }

    @Test
    void consultasJuntasNoVencimentoRecebemTodas401() throws Exception {
        passar(SETE_DIAS);
        CountDownLatch largada = new CountDownLatch(1);
        List<Future<Integer>> respostas = new ArrayList<>();
        try (ExecutorService fila = Executors.newFixedThreadPool(8)) {
            for (int i = 0; i < 8; i++) {
                Navegador aba = painel.copiarPara("painel.localhost");
                respostas.add(fila.submit(() -> {
                    largada.await();
                    return aba.get(NOVOS).andReturn().getResponse().getStatus();
                }));
            }
            largada.countDown();
            for (Future<Integer> resposta : respostas) {
                assertThat(resposta.get()).isEqualTo(401);
            }
        }
        assertThat(abertas()).isZero();
    }

    private void passar(Duration desdeOInicio) {
        agora = inicio.plus(desdeOInicio);
    }

    private ResultActions entrarDeNovo() throws Exception {
        return painel.post("/api/acesso/entrar", Map.of("email", horto.email(), "senha", senhaNova(horto)));
    }

    private void criadaEm(Instant quando) {
        jdbc.update("update SPRING_SESSION set CREATION_TIME = ? where PRINCIPAL_NAME = ?", quando.toEpochMilli(),
                principal());
    }

    private void semUsoPor(Duration tempo) {
        jdbc.update("update SPRING_SESSION set LAST_ACCESS_TIME = ? where PRINCIPAL_NAME = ?",
                Instant.now().minus(tempo).toEpochMilli(), principal());
    }

    private int abertas() {
        return jdbc.queryForObject("select count(*) from SPRING_SESSION where PRINCIPAL_NAME = ?", Integer.class,
                principal());
    }

    private String principal() {
        return "u" + jdbc.queryForObject("select id from usuario where loja_id = ?", Long.class, horto.id());
    }
}
