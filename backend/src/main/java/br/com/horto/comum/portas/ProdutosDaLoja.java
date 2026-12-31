package br.com.horto.comum.portas;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/** Implementada por {@code produtos}. Nunca inclui produto excluído. */
public interface ProdutosDaLoja {

    /** Os mais novos primeiro. */
    List<ProdutoPublico> catalogo(long lojaId, int max);

    List<String> primeirasFotos(long lojaId, int max);

    /** Loja sem produto pode faltar no mapa. */
    Map<Long, Long> contar(Collection<Long> lojaIds);
}
