package br.com.horto.comum.portas;

public record ProdutoPublico(long id, String nome, Categoria categoria, long precoCentavos,
        String descricao, String tamanho, String cuidados, String fotoId, boolean emFalta) {}
