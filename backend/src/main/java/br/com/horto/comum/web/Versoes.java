package br.com.horto.comum.web;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;

public final class Versoes {

    private Versoes() {}

    public static void conferir(int enviada, int atual) {
        if (enviada != atual) {
            throw new ErroApi(CodigoErro.VERSAO_DESATUALIZADA);
        }
    }
}
