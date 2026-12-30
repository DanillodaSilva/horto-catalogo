package br.com.horto.produtos;

import java.util.Collection;
import java.util.List;
import java.util.Map;

public interface Produtos {

    /** Excluído, de outra loja e inexistente simplesmente não voltam. */
    List<ProdutoDoPedido> paraPedido(long lojaId, Collection<Long> ids);

    /** Foto atual de cada produto. Quem saiu do catálogo ou não tem foto falta no mapa. */
    Map<Long, String> fotos(long lojaId, Collection<Long> ids);

    ProdutoPainel criar(long lojaId, ProdutoEntrada entrada);
}
