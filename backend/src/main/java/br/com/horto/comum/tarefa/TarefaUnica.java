package br.com.horto.comum.tarefa;

import br.com.horto.comum.tempo.Relogio;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Roda cada tarefa em um servidor por vez. A trava é uma linha com prazo, e não {@code GET_LOCK}, que prenderia uma
 * conexão do banco enquanto a tarefa espera a rede.
 */
@Component
public class TarefaUnica {

    private static final Logger log = LoggerFactory.getLogger(TarefaUnica.class);

    private final JdbcTemplate jdbc;
    private final Relogio relogio;

    public TarefaUnica(JdbcTemplate jdbc, Relogio relogio) {
        this.jdbc = jdbc;
        this.relogio = relogio;
    }

    /**
     * Chamar fora de transação. Passado o prazo, outro servidor pode começar: a tarefa ainda precisa das próprias
     * travas por linha.
     *
     * @return falso, sem rodar, se ela já está rodando. A exceção da tarefa sobe depois de soltar a trava.
     */
    public boolean rodar(String nome, Duration prazo, Runnable tarefa) {
        // @Transactional(NEVER) não serve: ela mesma prenderia a conexão até o fim do método.
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            throw new IllegalStateException("A tarefa " + nome + " não pode rodar dentro de uma transação.");
        }
        String dono = UUID.randomUUID().toString();
        if (!pegar(nome, dono, prazo)) {
            return false;
        }
        try {
            tarefa.run();
        } catch (Throwable falha) {
            try {
                soltar(nome, dono);
            } catch (RuntimeException aoSoltar) {
                // A causa é a falha da tarefa; a trava se solta sozinha no fim do prazo.
                falha.addSuppressed(aoSoltar);
            }
            throw falha;
        }
        soltar(nome, dono);
        return true;
    }

    private boolean pegar(String nome, String dono, Duration prazo) {
        Instant agora = relogio.agora();
        int linhas = jdbc.update("update trava_tarefa set dono = ?, ate = ? where nome = ? and ate <= ?",
                dono, utc(agora.plus(prazo)), nome, utc(agora));
        // Sem a linha, criada por migration, a tarefa pareceria ocupada para sempre.
        if (linhas == 0 && jdbc.queryForList("select nome from trava_tarefa where nome = ?", nome).isEmpty()) {
            throw new IllegalStateException("A tarefa " + nome + " não tem linha em trava_tarefa.");
        }
        return linhas == 1;
    }

    private void soltar(String nome, String dono) {
        if (jdbc.update("update trava_tarefa set ate = ? where nome = ? and dono = ?",
                utc(relogio.agora()), nome, dono) == 0) {
            log.warn("A tarefa {} passou do prazo e outra já começou.", nome);
        }
    }

    private static LocalDateTime utc(Instant instante) {
        return LocalDateTime.ofInstant(instante, ZoneOffset.UTC);
    }
}
