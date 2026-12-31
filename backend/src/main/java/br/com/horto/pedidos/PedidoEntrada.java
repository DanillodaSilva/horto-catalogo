package br.com.horto.pedidos;

import br.com.horto.clube.RitmoDoClube;
import br.com.horto.clube.TamanhoDoClube;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

record PedidoEntrada(
        @NotNull(message = CHAVE)
        @Pattern(regexp = "[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}", message = CHAVE) String chave,
        @NotNull(message = ITENS) @Size(max = 20, message = ITENS)
        List<@NotNull(message = ITENS) @Valid Item> itens,
        @NotNull(message = "Escolha uma data.") LocalDate dataDesejada,
        @NotNull(message = "Escolha manhã ou tarde.") PeriodoDoDia periodo,
        @NotNull(message = "Escolha retirada ou entrega.") Modalidade modalidade,
        @Valid Clube clube,
        @NotNull(message = ATUALIZE) Long totalVistoCentavos) {

    private static final String ATUALIZE = "Atualize a página.";
    private static final String CHAVE = "Atualize a página e tente de novo.";
    private static final String ITENS = "Escolha de 1 a 20 produtos.";

    PedidoEntrada {
        chave = chave == null ? null : chave.toLowerCase(Locale.ROOT);
    }

    /** Valor por mês que a pessoa viu; 0 sem assinatura. */
    long clubeVistoCentavos() {
        return clube == null ? 0 : clube.vistoCentavos();
    }

    record Clube(
            @NotNull(message = "Escolha o tamanho.") TamanhoDoClube tamanho,
            @NotNull(message = "Escolha de quanto em quanto tempo.") RitmoDoClube ritmo,
            @NotNull(message = ATUALIZE) @Min(value = 0, message = ATUALIZE)
            @Max(value = 800_000, message = ATUALIZE) Long vistoCentavos) {}

    record Item(
            @NotNull(message = "Escolha o produto.") Long produtoId,
            @NotNull(message = QUANTIDADE) @Min(value = 1, message = QUANTIDADE)
            @Max(value = 20, message = QUANTIDADE) Integer quantidade) {

        private static final String QUANTIDADE = "Escolha de 1 a 20 unidades.";
    }
}
