package br.com.horto.comum.web;

import jakarta.servlet.http.HttpServletRequest;

/** Caminho já decodificado e normalizado pelo servidor, o único que serve para decidir acesso. */
public final class Caminho {

    /** Aviso do Mercado Pago: a única rota do painel sem sessão nem CSRF. */
    public static final String AVISO_MP = "/api/avisos/mercadopago";

    private Caminho() {}

    public static String de(HttpServletRequest requisicao) {
        String resto = requisicao.getPathInfo();
        return resto == null ? requisicao.getServletPath() : requisicao.getServletPath() + resto;
    }

    /** Verdadeiro para o próprio grupo e o que estiver abaixo dele, mas não para "/apiario" em "/api". */
    public static boolean dentroDe(String caminho, String grupo) {
        return caminho.equals(grupo) || caminho.startsWith(grupo + "/");
    }

    /**
     * Decide a liberação do aviso: endereço do painel, POST e caminho exato. Só o primeiro filtro chama, porque é
     * ele quem conhece o endereço; os outros perguntam a {@link #ehAvisoMp}.
     */
    public static void marcarAvisoMp(HttpServletRequest requisicao, boolean noPainel) {
        if (noPainel && requisicao.getMethod().equals("POST") && de(requisicao).equals(AVISO_MP)) {
            requisicao.setAttribute(AVISO_MP, true);
        }
    }

    public static boolean ehAvisoMp(HttpServletRequest requisicao) {
        return requisicao.getAttribute(AVISO_MP) != null;
    }
}
