package br.com.horto.comum.web;

public final class Textos {

    private Textos() {}

    /** Apara as pontas; texto vazio vira {@code null}. */
    public static String limpar(String texto) {
        if (texto == null) {
            return null;
        }
        String limpo = texto.replace("\r\n", "\n").strip();
        return limpo.isEmpty() ? null : limpo;
    }
}
