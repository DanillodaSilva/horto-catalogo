package br.com.horto.clube;

import br.com.horto.comum.web.SemControle;
import br.com.horto.comum.web.Textos;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record ClubeEntrada(
        @NotNull(message = ATUALIZE) Boolean ativo,
        @NotNull(message = DESCONTO) @Min(value = 0, message = DESCONTO)
        @Max(value = 30, message = DESCONTO) Integer descontoSemanal,
        @NotNull(message = DESCONTO) @Min(value = 0, message = DESCONTO)
        @Max(value = 30, message = DESCONTO) Integer descontoQuinzenal,
        @NotNull(message = ATUALIZE) @Size(max = 3, message = REPETIDO)
        List<@NotNull(message = ATUALIZE) @Valid Tamanho> tamanhos,
        @NotNull(message = ATUALIZE) Integer versao) {

    static final String REPETIDO = "Cada tamanho aparece uma vez.";
    private static final String ATUALIZE = "Atualize a página.";
    private static final String DESCONTO = "Use um desconto de 0 a 30%.";

    public record Tamanho(
            @NotNull(message = "Escolha o tamanho.") TamanhoDoClube tamanho,
            @NotNull(message = "Escreva o nome do tamanho.")
            @Size(max = 30, message = "Use até 30 letras.") @SemControle String nome,
            @Size(max = 40, message = "Use até 40 letras.") @SemControle String apoio,
            @NotNull(message = PRECO) @Min(value = 100, message = PRECO)
            @Max(value = 200_000, message = PRECO) Long precoCentavos) {

        private static final String PRECO = "Use um preço de R$ 1,00 a R$ 2.000,00.";

        public Tamanho {
            nome = Textos.limpar(nome);
            apoio = Textos.limpar(apoio);
        }
    }
}
