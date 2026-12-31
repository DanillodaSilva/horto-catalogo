package br.com.horto.pedidos;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/** O que o horto tem pela frente: vendas do mês, pedidos sem resposta e entregas dos próximos 7 dias. */
record AgendaPainel(YearMonth mes, long vendidoCentavos, long esperando, List<Dia> dias) {

    record Dia(LocalDate data, long pedidos) {}
}
