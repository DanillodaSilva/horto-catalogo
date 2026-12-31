package br.com.horto.comum.tempo;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import org.springframework.stereotype.Component;

/** Único lugar que conhece o fuso das lojas: o resto do sistema trabalha em UTC. */
@Component
public class Relogio {

    public static final String FUSO = "America/Sao_Paulo";

    private final Clock clock;

    public Relogio(Clock clock) {
        this.clock = clock;
    }

    public Instant agora() {
        return clock.instant();
    }

    public LocalDate hoje() {
        return LocalDate.ofInstant(agora(), fuso());
    }

    public LocalTime hora() {
        return LocalTime.ofInstant(agora(), fuso());
    }

    public ZoneId fuso() {
        return ZoneId.of(FUSO);
    }
}
