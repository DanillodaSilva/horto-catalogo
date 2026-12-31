package br.com.horto.endereco;

import java.util.Collection;
import java.util.Map;

/** Endereços completos, com esquema e porta e sem barra no fim. */
public interface Enderecos {

    /** O domínio próprio ativo ou, sem ele, o endereço incluso. */
    String oficial(long lojaId);

    Map<Long, String> oficiais(Collection<LojaDados> lojas);

    String incluso(String slug);
}
