package br.com.horto.produtos;

import br.com.horto.comum.portas.Categoria;
import br.com.horto.comum.portas.CorDaFlor;
import br.com.horto.comum.portas.Luz;
import br.com.horto.comum.portas.Ocasiao;
import java.time.Instant;
import java.util.List;

public record ProdutoPainel(long id, String nome, Categoria categoria, long precoCentavos, String descricao,
        String tamanho, String cuidados, String fotoId, boolean emFalta, List<Ocasiao> ocasioes, List<Luz> luz,
        CorDaFlor cor, int versao, Instant criadoEm) {}
