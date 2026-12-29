package br.com.horto.produtos;

import java.util.Collection;
import java.util.List;

public interface Produtos {

    /** Excluído, de outra loja e inexistente simplesmente não voltam. */
    List<ProdutoDoPedido> paraPedido(long lojaId, Collection<Long> ids);

    ProdutoPainel criar(long lojaId, ProdutoEntrada entrada);

    ProdutoPainel mudarVenda(long lojaId, long id, boolean aVenda);
}
