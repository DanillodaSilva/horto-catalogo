package br.com.horto.comum.portas;

import java.util.List;

public record ProdutoPublico(long id, String nome, Categoria categoria, long precoCentavos,
        String descricao, String tamanho, String cuidados, String fotoId, boolean emFalta,
        List<Ocasiao> ocasioes, List<Luz> luz, CorDaFlor cor) {}
