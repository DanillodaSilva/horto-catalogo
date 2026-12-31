package br.com.horto.endereco;

import br.com.horto.comum.PropriedadesApp;
import br.com.horto.comum.tempo.Relogio;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Confere por dia os domínios ativos. Um domínio vencido pode ser registrado por outra pessoa, e o
 * endereço incluso continuaria mandando os clientes do horto para ela.
 */
@Component
class ConferenciaDeDominios {

    static final int MAXIMO_DE_ERRADAS = 3;

    private static final Logger log = LoggerFactory.getLogger(ConferenciaDeDominios.class);

    private final LojaDominioRepositorio dominios;
    private final ConsultaDns dns;
    private final PropriedadesApp app;
    private final ApplicationEventPublisher eventos;
    private final TransactionTemplate transacao;

    ConferenciaDeDominios(LojaDominioRepositorio dominios, ConsultaDns dns, PropriedadesApp app,
            ApplicationEventPublisher eventos, TransactionTemplate transacao) {
        this.dominios = dominios;
        this.dns = dns;
        this.app = app;
        this.eventos = eventos;
        this.transacao = transacao;
    }

    @Scheduled(cron = "0 0 4 * * *", zone = Relogio.FUSO)
    void conferir() {
        for (LojaDominio ativo : dominios.findByStatus(StatusDominio.ATIVO)) {
            try {
                conferir(ativo.lojaId(), ativo.dominio());
            } catch (RuntimeException e) {
                // Um domínio com problema não impede a conferência dos outros.
                log.warn("Conferência do domínio da loja {} falhou: {}.", ativo.lojaId(),
                        e.getClass().getSimpleName());
            }
        }
    }

    /** A consulta fica fora da transação, para não prender uma conexão do banco esperando o DNS. */
    private void conferir(long lojaId, String dominio) {
        switch (ResultadoDns.avaliar(dns.consultar(dominio), app.ipPublico()).situacao()) {
            case ATIVO -> dominios.zerarErradas(lojaId, dominio);
            case OUTRO_DESTINO, SEM_REGISTRO -> somarErrada(lojaId, dominio);
            case SEM_RESPOSTA -> { }
        }
    }

    private void somarErrada(long lojaId, String dominio) {
        transacao.executeWithoutResult(status -> {
            dominios.somarErrada(lojaId, dominio);
            if (dominios.rebaixar(lojaId, dominio, MAXIMO_DE_ERRADAS) > 0) {
                eventos.publishEvent(new LojaMudou(lojaId));
                log.warn("O domínio da loja {} deixou de apontar para cá e voltou para pendente.", lojaId);
            }
        });
    }
}
