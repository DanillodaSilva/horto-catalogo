package br.com.horto.pedidos;

import br.com.horto.comum.erro.ErroApi;
import java.time.DateTimeException;
import java.time.LocalDate;

/** Filtro da lista de pedidos pelo dia desejado, com as duas pontas incluídas. */
record FaixaDeDias(LocalDate primeiro, LocalDate ultimo) {

    private static final int MAXIMO = 31;

    /** Nulo quando nenhum dia foi pedido. */
    static FaixaDeDias ler(String dia, String ate) {
        if (dia == null) {
            if (ate != null) {
                throw ErroApi.campo("ate", "Escolha também o primeiro dia.");
            }
            return null;
        }
        LocalDate primeiro = data("dia", dia);
        LocalDate ultimo = ate == null ? primeiro : data("ate", ate);
        if (ultimo.isBefore(primeiro) || ultimo.isAfter(primeiro.plusDays(MAXIMO))) {
            throw ErroApi.campo("ate", "Escolha até 31 dias depois do primeiro.");
        }
        return new FaixaDeDias(primeiro, ultimo);
    }

    private static LocalDate data(String campo, String texto) {
        // O formato vem antes: LocalDate também aceita anos que o banco não guarda.
        if (texto.matches("[1-9]\\d{3}-\\d{2}-\\d{2}")) {
            try {
                return LocalDate.parse(texto);
            } catch (DateTimeException e) {
                // Cai na mensagem abaixo.
            }
        }
        throw ErroApi.campo(campo, "Escolha uma data válida.");
    }
}
