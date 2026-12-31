package br.com.horto;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

/** Anda como o de verdade até alguém parar. {@link BaseIntegracao} solta depois de cada teste. */
public class RelogioDeTeste extends Clock {

    private volatile Instant parado;

    public void parar(Instant em) {
        parado = em;
    }

    public void parar(String em) {
        parar(Instant.parse(em));
    }

    /** Para no instante atual, já adiantado. */
    public void avancar(Duration tempo) {
        parar(instant().plus(tempo));
    }

    public void soltar() {
        parado = null;
    }

    @Override
    public Instant instant() {
        Instant fixo = parado;
        return fixo == null ? Instant.now() : fixo;
    }

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId fuso) {
        throw new UnsupportedOperationException();
    }
}
