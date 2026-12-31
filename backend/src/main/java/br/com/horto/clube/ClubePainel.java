package br.com.horto.clube;

import java.util.List;

public record ClubePainel(boolean ativo, int descontoSemanal, int descontoQuinzenal,
        List<TamanhoOferecido> tamanhos, int versao) {

    /** Loja que nunca salvou. */
    static final ClubePainel NUNCA_SALVO = new ClubePainel(false, 0, 0, List.of(), 0);
}
