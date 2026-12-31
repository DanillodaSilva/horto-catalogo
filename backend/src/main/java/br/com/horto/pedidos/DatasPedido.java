package br.com.horto.pedidos;

import br.com.horto.endereco.DiaSemana;
import java.time.LocalDate;
import java.util.List;

record DatasPedido(List<LocalDate> primeiras, LocalDate primeira, LocalDate ultima, List<DiaSemana> diasSemana) {

    boolean aceita(LocalDate data) {
        return !data.isBefore(primeira) && !data.isAfter(ultima)
                && diasSemana.contains(DiaSemana.de(data.getDayOfWeek()));
    }
}
