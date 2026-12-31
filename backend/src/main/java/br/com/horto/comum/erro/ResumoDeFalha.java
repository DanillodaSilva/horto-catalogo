package br.com.horto.comum.erro;

import java.util.Arrays;
import java.util.stream.Collectors;

/** Descreve uma exceção para o log sem a mensagem, que pode ter e-mail ou outro dado gravado. */
public final class ResumoDeFalha {

    private static final int MAX_CAUSAS = 8;
    private static final int LINHAS_POR_CAUSA = 12;

    private ResumoDeFalha() {}

    public static String de(Throwable erro) {
        StringBuilder texto = new StringBuilder();
        Throwable atual = erro;
        for (int i = 0; atual != null && i < MAX_CAUSAS; i++, atual = atual.getCause()) {
            texto.append(i == 0 ? "" : "\ncausa: ").append(atual.getClass().getName())
                    .append(Arrays.stream(atual.getStackTrace())
                            .limit(LINHAS_POR_CAUSA)
                            .map(linha -> "\n    em " + linha)
                            .collect(Collectors.joining()));
        }
        return texto.toString();
    }
}
