package br.com.horto.produtos;

import br.com.horto.comum.portas.Categoria;
import java.time.Instant;

public record ProdutoPainel(long id, String nome, Categoria categoria, long precoCentavos, String descricao,
        String tamanho, String cuidados, String fotoId, boolean emFalta, int versao, Instant criadoEm) {}
