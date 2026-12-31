package br.com.horto.endereco;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import java.time.LocalTime;
import java.util.EnumSet;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

@RecordApplicationEvents
class LojasTest extends BaseApi {

    @Autowired
    private Lojas lojas;

    @Autowired
    private Dominios dominios;

    @Autowired
    private TransactionTemplate transacao;

    /** Quem ouve na hora está dentro da transação: a assinatura nasce com a loja. */
    @Test
    void lojaNovaAvisaUmaVez(@Autowired ApplicationEvents eventos) throws Exception {
        long id = criarHorto(admin()).id();
        assertThat(eventos.stream(LojaCriada.class)).containsExactly(new LojaCriada(id));
        lojas.alterarStatus(id, StatusLoja.PAUSADA);
        assertThat(eventos.stream(LojaCriada.class)).hasSize(1);
    }

    @Test
    void lojaNovaGravaELeTudo() throws Exception {
        long id = criarHorto(admin()).id();
        LojaDados loja = lojas.exigir(id);
        assertThat(loja.horaLimite()).isEqualTo(LocalTime.of(14, 0));
        assertThat(loja.diasSemana()).containsExactlyElementsOf(EnumSet.range(DiaSemana.SEG, DiaSemana.SAB));
        assertThat(loja.status()).isEqualTo(StatusLoja.ATIVA);
        assertThat(loja.whatsapp()).isEqualTo("5500900000001");
        assertThat(coluna(id, "cast(hora_limite as char)")).isEqualTo("14:00:00");
        assertThat(coluna(id, "cast(dias_semana as char)")).isEqualTo("SEG,TER,QUA,QUI,SEX,SAB");
        VisualDados visual = lojas.visual(id);
        assertThat(visual.letra()).isEqualTo(Letra.ITALIANA);
        assertThat(visual.cantos()).isEqualTo(18);
        assertThat(visual.cores().contorno()).isEqualTo("#b58e62");
        assertThat(visual.cores().abertura()).isEqualTo("#2c3a22");
        assertThat(visual.frase()).isEqualTo("Dê flores que ninguém esquece");
        assertThat(lojas.campoExtra(id)).isEqualTo(CampoExtra.OCASIOES);
        assertThat(dominios.definir(id, "d" + id + ".exemplo.com").status()).isEqualTo(StatusDominio.PENDENTE);
        assertThat(dominios.atual(id)).isEqualTo(
                new DominioDados("d" + id + ".exemplo.com", StatusDominio.PENDENTE, null));
    }

    @Test
    void atendimentoGravaELeEConfereAVersao() throws Exception {
        long id = criarHorto(admin()).id();
        DadosAtendimento novo = new DadosAtendimento(EnumSet.of(DiaSemana.DOM, DiaSemana.QUA), 0,
                LocalTime.of(23, 59), false, true);
        assertThat(lojas.alterarAtendimento(id, novo, 0).versao()).isEqualTo(1);
        LojaDados loja = lojas.exigir(id);
        assertThat(loja.diasSemana()).containsExactly(DiaSemana.QUA, DiaSemana.DOM);
        assertThat(loja.horaLimite()).isEqualTo(LocalTime.of(23, 59));
        assertThat(loja.fazRetirada()).isFalse();
        assertThat(coluna(id, "cast(hora_limite as char)")).isEqualTo("23:59:00");
        assertThatThrownBy(() -> lojas.alterarAtendimento(id, novo, 0))
                .isInstanceOfSatisfying(ErroApi.class,
                        e -> assertThat(e.codigo()).isEqualTo(CodigoErro.VERSAO_DESATUALIZADA));
    }

    @Test
    void salvarDadosNaoDesfazNumeroDoPedidoNemStatus() throws Exception {
        long id = criarHorto(admin()).id();
        transacao.executeWithoutResult(t -> {
            LojaTravada travada = lojas.travarParaPedido(id);
            assertThat(travada.proximoPedido()).isEqualTo(1);
            assertThat(travada.loja()).isEqualTo(lojas.exigir(id));
            lojas.avancarNumero(id);
        });
        lojas.alterarStatus(id, StatusLoja.PAUSADA);
        lojas.alterarDados(id, new DadosLoja("Outro nome", null, "5500900000002"), 0);
        assertThat(coluna(id, "proximo_pedido")).isEqualTo("2");
        assertThat(lojas.exigir(id).pausada()).isTrue();
        assertThat(lojas.exigir(id).cidade()).isNull();
    }

    @Test
    void travarExigeTransacaoAberta() {
        assertThatThrownBy(() -> lojas.travarParaPedido(1)).isInstanceOf(IllegalTransactionStateException.class);
        assertThatThrownBy(() -> lojas.avancarNumero(1)).isInstanceOf(IllegalTransactionStateException.class);
    }

    @Test
    void esperaPelaTravaTemLimite() throws Exception {
        long id = criarHorto(admin()).id();
        CountDownLatch travou = new CountDownLatch(1);
        CountDownLatch terminou = new CountDownLatch(1);
        try (var executor = Executors.newSingleThreadExecutor()) {
            var primeira = executor.submit(() -> transacao.executeWithoutResult(t -> {
                lojas.travarParaPedido(id);
                travou.countDown();
                try {
                    terminou.await(30, TimeUnit.SECONDS);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }));
            assertThat(travou.await(10, TimeUnit.SECONDS)).isTrue();
            long inicio = System.nanoTime();
            assertThatThrownBy(() -> transacao.executeWithoutResult(t -> lojas.travarParaPedido(id)))
                    .isInstanceOfAny(QueryTimeoutException.class, PessimisticLockingFailureException.class);
            assertThat(TimeUnit.NANOSECONDS.toSeconds(System.nanoTime() - inicio)).isBetween(4L, 10L);
            terminou.countDown();
            primeira.get(10, TimeUnit.SECONDS);
        }
    }

    private String coluna(long id, String expressao) {
        return jdbc.queryForObject("select " + expressao + " from loja where id = ?", String.class, id);
    }
}
