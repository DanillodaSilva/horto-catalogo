package br.com.horto.pedidos;

import br.com.horto.clube.ClubePublico;
import java.util.List;

/**
 * Situação atual completa, para a tela mostrar de uma vez tudo o que mudou. {@code clube} é a oferta da loja e
 * {@code clubeEscolhido}, o que aconteceu com a assinatura pedida; nulo se o pedido não tinha.
 */
record PedidoConflito(List<ItemConferido> itens, long totalCentavos, boolean fazRetirada, boolean fazEntrega,
        DatasPedido datas, ClubePublico clube, ClubeConferido clubeEscolhido) {

    enum Situacao { OK, EM_FALTA, INDISPONIVEL }

    record ItemConferido(long produtoId, Situacao situacao, Long precoCentavos) {}

    record ClubeConferido(Situacao situacao, Long centavos) {}
}
