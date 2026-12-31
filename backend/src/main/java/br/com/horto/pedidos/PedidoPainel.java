package br.com.horto.pedidos;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** {@code periodo} é nulo nos pedidos de antes de existir essa escolha. */
record PedidoPainel(long id, int numero, List<Item> itens, long totalCentavos, LocalDate dataDesejada,
        PeriodoDoDia periodo, Modalidade modalidade, ClubeDoPedido clube, StatusPedido status, Instant criadoEm,
        Instant statusEm, boolean visto) {

    /** {@code fotoId} é a foto que o produto tem hoje; nulo se ele saiu do catálogo. */
    record Item(String nome, long precoCentavos, int quantidade, long subtotalCentavos, String fotoId) {}
}
