package br.com.horto.endereco;

import java.util.List;

public record RespostaDns(boolean respondeu, List<String> a, List<String> aaaa) {

    public static final RespostaDns SEM_RESPOSTA = new RespostaDns(false, List.of(), List.of());
}
