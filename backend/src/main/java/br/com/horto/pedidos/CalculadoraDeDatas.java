package br.com.horto.pedidos;

import br.com.horto.endereco.DiaSemana;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import java.util.function.Predicate;

/** Datas que o cliente pode escolher. Não consulta relógio nem banco. */
final class CalculadoraDeDatas {

    private static final int PRAZO_MAXIMO = 60;
    private static final int PRIMEIRAS = 5;

    private CalculadoraDeDatas() {}

    static DatasPedido calcular(LocalDate hoje, LocalTime hora, int antecedencia, LocalTime limite,
            Set<DiaSemana> dias) {
        LocalDate base = hoje.plusDays(hora.isBefore(limite) ? antecedencia : antecedencia + 1L);
        LocalDate ultima = hoje.plusDays(PRAZO_MAXIMO);
        Predicate<LocalDate> trabalha = dia -> dias.contains(DiaSemana.de(dia.getDayOfWeek()));
        // Antecedência de até 30 dias: sempre sobra pelo menos uma semana inteira antes do prazo.
        List<LocalDate> primeiras = base.datesUntil(ultima.plusDays(1)).filter(trabalha).limit(PRIMEIRAS).toList();
        return new DatasPedido(primeiras, primeiras.getFirst(), ultima, dias.stream().sorted().toList());
    }
}
