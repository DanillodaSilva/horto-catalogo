package br.com.horto.comum.tarefa;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.horto.BaseIntegracao;
import br.com.horto.comum.tempo.Relogio;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import javax.sql.DataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

class TarefaUnicaTest extends BaseIntegracao {

    private static final Duration PRAZO = Duration.ofMinutes(5);

    @Autowired
    private TarefaUnica tarefas;

    @Autowired
    private Relogio relogio;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private DataSource banco;

    @Autowired
    private TransactionTemplate transacao;

    @BeforeEach
    void limpar() {
        limparPlanos(jdbc);
        RELOGIO.parar("2027-02-04T03:00:00.123456789Z");
    }

    @Test
    void variasAoMesmoTempoSoUmaRoda() throws Exception {
        int total = 4;
        CyclicBarrier largada = new CyclicBarrier(total);
        CountDownLatch perderam = new CountDownLatch(total - 1);
        AtomicInteger rodadas = new AtomicInteger();
        List<Future<Boolean>> respostas = new ArrayList<>();
        try (var executor = Executors.newFixedThreadPool(total)) {
            for (int i = 0; i < total; i++) {
                respostas.add(executor.submit(() -> {
                    largada.await(20, TimeUnit.SECONDS);
                    boolean rodou = tarefas.rodar("emails", PRAZO, () -> {
                        rodadas.incrementAndGet();
                        esperar(perderam);
                    });
                    if (!rodou) {
                        perderam.countDown();
                    }
                    return rodou;
                }));
            }
            int venceram = 0;
            for (Future<Boolean> resposta : respostas) {
                venceram += resposta.get(40, TimeUnit.SECONDS) ? 1 : 0;
            }
            assertThat(venceram).isEqualTo(1);
        }
        assertThat(rodadas).hasValue(1);
    }

    @Test
    void umaTarefaNaoSeguraOutraEFicaLivreNoFim() {
        assertThat(tarefas.rodar("emails", PRAZO, () -> {
            assertThat(roda("emails")).isFalse();
            assertThat(roda("mensalidade")).isTrue();
        })).isTrue();
        assertThat(roda("emails")).isTrue();
    }

    @Test
    void outraSoAssumeQuandoOPrazoVence() {
        tarefas.rodar("emails", PRAZO, () -> {
            RELOGIO.avancar(PRAZO.minusMillis(1));
            assertThat(roda("emails")).isFalse();
            RELOGIO.avancar(Duration.ofMillis(1));
            assertThat(roda("emails")).isTrue();
        });
    }

    @Test
    void quemPassouDoPrazoNaoSoltaATravaDoOutro() {
        String outro = UUID.randomUUID().toString();
        tarefas.rodar("emails", PRAZO, () -> jdbc.update(
                "update trava_tarefa set dono = ?, ate = '2027-02-04 03:20:00' where nome = 'emails'", outro));
        assertThat(roda("emails")).isFalse();
        assertThat(jdbc.queryForObject("select dono from trava_tarefa where nome = 'emails'", String.class))
                .isEqualTo(outro);
    }

    @Test
    void excecaoNoMeioSobeESoltaATrava() {
        IllegalStateException falha = new IllegalStateException("falha de teste");
        assertThatThrownBy(() -> tarefas.rodar("emails", PRAZO, () -> {
            throw falha;
        })).isSameAs(falha);
        assertThat(roda("emails")).isTrue();
    }

    @Test
    void falhaAoSoltarNaoEscondeADaTarefa() {
        DataAccessResourceFailureException queda = new DataAccessResourceFailureException("queda de teste");
        TarefaUnica semSoltar = new TarefaUnica(new JdbcTemplate(banco) {
            @Override
            public int update(String sql, Object... valores) {
                if (sql.startsWith("update trava_tarefa set ate")) {
                    throw queda;
                }
                return super.update(sql, valores);
            }
        }, relogio);
        IllegalStateException falha = new IllegalStateException("falha de teste");

        assertThatThrownBy(() -> semSoltar.rodar("emails", PRAZO, () -> {
            throw falha;
        })).isSameAs(falha).hasSuppressedException(queda);
        assertThatThrownBy(() -> semSoltar.rodar("mensalidade", PRAZO, () -> { })).isSameAs(queda);
    }

    @Test
    void trabalhoNaoPrendeConexaoDoBanco() {
        assertThat(tarefas.rodar("emails", PRAZO, () -> {
            jdbc.queryForObject("select 1", Integer.class);
            assertThat(TransactionSynchronizationManager.isSynchronizationActive()).isFalse();
            assertThat(TransactionSynchronizationManager.getResource(banco)).isNull();
        })).isTrue();
        assertThatThrownBy(() -> transacao.executeWithoutResult(t -> roda("emails")))
                .hasMessageContaining("dentro de uma transação");
    }

    @Test
    void nomeSemLinhaNaTabelaFalhaEmVezDeParecerOcupada() {
        assertThatThrownBy(() -> roda("inventada")).hasMessageContaining("inventada");
    }

    private boolean roda(String nome) {
        return tarefas.rodar(nome, PRAZO, () -> { });
    }

    private static void esperar(CountDownLatch sinal) {
        try {
            assertThat(sinal.await(20, TimeUnit.SECONDS)).isTrue();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
