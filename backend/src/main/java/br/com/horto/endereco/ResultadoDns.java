package br.com.horto.endereco;

import java.util.List;

public record ResultadoDns(Situacao situacao, List<String> encontrados) {

    public enum Situacao { ATIVO, OUTRO_DESTINO, SEM_REGISTRO, SEM_RESPOSTA }
}
