package br.com.horto.pedidos;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * {@code agora} é a hora do servidor, lida antes da busca, para o painel não depender do relógio do aparelho.
 * {@code naoVistos} conta todos, mesmo os que não couberam na lista. {@code ultimoId} é o maior da loja, visto ou
 * não; sem pedido, 0.
 */
record PedidosNovos(Instant agora, long naoVistos, long ultimoId, List<Novo> pedidos) {

    /** {@code periodo} é nulo nos pedidos de antes de existir essa escolha. */
    record Novo(long id, int numero, String resumo, long totalCentavos, LocalDate data, PeriodoDoDia periodo,
            Modalidade modalidade, Instant criadoEm) {}
}
