package br.com.horto.produtos;

import br.com.horto.comum.portas.Categoria;
import br.com.horto.comum.web.SemControle;
import br.com.horto.comum.web.Textos;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** {@code versao} só é usada, e exigida, ao alterar. */
public record ProdutoEntrada(
        @NotNull(message = "Escreva o nome do produto.")
        @Size(max = 60, message = "Use até 60 caracteres.") @SemControle String nome,
        @NotNull(message = "Escolha a categoria.") Categoria categoria,
        @NotNull(message = PRECO) @Min(value = 1, message = PRECO)
        @Max(value = 999_999, message = "O preço vai até R$ 9.999,99.") Long precoCentavos,
        @Size(max = 300, message = "Use até 300 caracteres.") @SemControle(quebras = true) String descricao,
        @Size(max = 40, message = "Use até 40 caracteres.") @SemControle String tamanho,
        @Size(max = 120, message = "Use até 120 caracteres.") @SemControle String cuidados,
        String fotoId,
        Integer versao) {

    private static final String PRECO = "Coloque um preço maior que zero, como 89,90.";

    public ProdutoEntrada {
        nome = Textos.limpar(nome);
        descricao = Textos.limpar(descricao);
        tamanho = Textos.limpar(tamanho);
        cuidados = Textos.limpar(cuidados);
        fotoId = Textos.limpar(fotoId);
    }
}
