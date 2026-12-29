package br.com.horto.pedidos;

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
        @NotNull(message = ITENS) @Size(min = 1, max = 20, message = ITENS)
        List<@NotNull(message = ITENS) @Valid Item> itens,
        @NotNull(message = "Escolha uma data.") LocalDate dataDesejada,
        @NotNull(message = "Escolha retirada ou entrega.") Modalidade modalidade,
        @NotNull(message = "Atualize a página.") Long totalVistoCentavos) {

    private static final String CHAVE = "Atualize a página e tente de novo.";
    private static final String ITENS = "Escolha de 1 a 20 produtos.";

    PedidoEntrada {
        chave = chave == null ? null : chave.toLowerCase(Locale.ROOT);
    }

    record Item(
            @NotNull(message = "Escolha o produto.") Long produtoId,
            @NotNull(message = QUANTIDADE) @Min(value = 1, message = QUANTIDADE)
            @Max(value = 20, message = QUANTIDADE) Integer quantidade) {

        private static final String QUANTIDADE = "Escolha de 1 a 20 unidades.";
    }
}
