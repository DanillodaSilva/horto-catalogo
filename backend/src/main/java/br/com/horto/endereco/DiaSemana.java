package br.com.horto.endereco;

import java.time.DayOfWeek;

/** Na ordem da semana usada no banco e nas telas. */
public enum DiaSemana {
    SEG, TER, QUA, QUI, SEX, SAB, DOM;

    public static DiaSemana de(DayOfWeek dia) {
        return values()[dia.ordinal()];
    }
}
