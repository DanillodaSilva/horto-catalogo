package br.com.horto.pedidos;

import java.util.List;

record PedidosPainel(Resumo resumo, List<PedidoPainel> pedidos, boolean temMais, boolean existePedido) {

    record Resumo(long recebidos, long vendidos, long valorVendidoCentavos) {}
}
