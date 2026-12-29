package br.com.horto.endereco;

import java.util.Locale;
import java.util.regex.Pattern;

final class NomeDeHost {

    private static final Pattern PORTA = Pattern.compile(":\\d*$");
    private static final Pattern PERMITIDO = Pattern.compile("[a-z0-9.-]{1,253}");
    private static final Pattern SO_NUMEROS = Pattern.compile("[0-9.]+");

    private NomeDeHost() {}

    /** Minúsculas, sem porta e sem um ponto final. {@code null} para IP ou nome fora do formato. */
    static String normalizar(String host) {
        if (host == null) {
            return null;
        }
        String nome = PORTA.matcher(host.toLowerCase(Locale.ROOT)).replaceFirst("");
        if (nome.endsWith(".")) {
            nome = nome.substring(0, nome.length() - 1);
        }
        return PERMITIDO.matcher(nome).matches() && !SO_NUMEROS.matcher(nome).matches() ? nome : null;
    }
}
