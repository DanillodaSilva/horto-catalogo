package br.com.horto.comum.web;

import jakarta.servlet.http.HttpServletRequest;

/** Caminho já decodificado e normalizado pelo servidor, o único que serve para decidir acesso. */
public final class Caminho {

    private Caminho() {}

    public static String de(HttpServletRequest requisicao) {
        String resto = requisicao.getPathInfo();
        return resto == null ? requisicao.getServletPath() : requisicao.getServletPath() + resto;
    }

    /** Verdadeiro para o próprio grupo e o que estiver abaixo dele, mas não para "/apiario" em "/api". */
    public static boolean dentroDe(String caminho, String grupo) {
        return caminho.equals(grupo) || caminho.startsWith(grupo + "/");
    }
}
