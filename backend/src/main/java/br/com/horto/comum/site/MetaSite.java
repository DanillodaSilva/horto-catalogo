package br.com.horto.comum.site;

/** Dados do cabeçalho da página, ainda sem escape. */
public record MetaSite(String contexto, int status, String titulo, String descricao, String url,
        String imagemUrl, String corTema, String icone, boolean noindex) {}
