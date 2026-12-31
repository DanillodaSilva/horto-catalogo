package br.com.horto.pedidos;

import java.time.LocalDate;
import java.util.List;

record PedidoCriado(int numero, List<ItemDoPedido> itens, long totalCentavos, LocalDate dataDesejada,
        PeriodoDoDia periodo, Modalidade modalidade, ClubeDoPedido clube) {

    record ItemDoPedido(String nome, long precoCentavos, int quantidade, long subtotalCentavos) {}
}
