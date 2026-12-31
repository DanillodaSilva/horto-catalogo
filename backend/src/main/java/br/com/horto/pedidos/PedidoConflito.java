package br.com.horto.pedidos;

import java.util.List;

/** Situação atual completa, para a tela mostrar de uma vez tudo o que mudou. */
record PedidoConflito(List<ItemConferido> itens, long totalCentavos, boolean fazRetirada, boolean fazEntrega,
        DatasPedido datas) {

    enum Situacao { OK, EM_FALTA, INDISPONIVEL }

    record ItemConferido(long produtoId, Situacao situacao, Long precoCentavos) {}
}
