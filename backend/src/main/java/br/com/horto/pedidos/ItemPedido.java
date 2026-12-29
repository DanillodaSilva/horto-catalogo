package br.com.horto.pedidos;

import jakarta.persistence.Embeddable;

/** Nome e preço do momento do pedido, que não acompanham o produto. */
@Embeddable
record ItemPedido(long produtoId, String nome, long precoCentavos, int quantidade) {

    long subtotal() {
        return precoCentavos * quantidade;
    }
}
