package br.com.horto.pedidos;

import java.time.LocalDate;
import java.util.List;

record PedidoCriado(int numero, List<ItemDoPedido> itens, long totalCentavos, LocalDate dataDesejada,
        Modalidade modalidade) {

    record ItemDoPedido(String nome, long precoCentavos, int quantidade, long subtotalCentavos) {}
}
