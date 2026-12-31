package br.com.horto.comum.portas;

import java.util.Collection;
import java.util.Map;

/** Implementada por {@code pedidos}. */
public interface PedidosDaLoja {

    /** Loja sem pedido pode faltar no mapa. */
    Map<Long, Long> contar(Collection<Long> lojaIds);
}
