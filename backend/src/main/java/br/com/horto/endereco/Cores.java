package br.com.horto.endereco;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.Locale;

/** As 8 cores da loja, sempre como {@code #rrggbb} em minúsculas. */
public record Cores(
        @NotNull(message = INVALIDA) @Pattern(regexp = FORMATO, message = INVALIDA) String fundo,
        @NotNull(message = INVALIDA) @Pattern(regexp = FORMATO, message = INVALIDA) String papel,
        @NotNull(message = INVALIDA) @Pattern(regexp = FORMATO, message = INVALIDA) String faixa,
        @NotNull(message = INVALIDA) @Pattern(regexp = FORMATO, message = INVALIDA) String botao,
        @NotNull(message = INVALIDA) @Pattern(regexp = FORMATO, message = INVALIDA) String preco,
        @NotNull(message = INVALIDA) @Pattern(regexp = FORMATO, message = INVALIDA) String texto,
        @NotNull(message = INVALIDA) @Pattern(regexp = FORMATO, message = INVALIDA) String contorno,
        @NotNull(message = INVALIDA) @Pattern(regexp = FORMATO, message = INVALIDA) String abertura) {

    private static final String FORMATO = "#[0-9a-f]{6}";
    private static final String INVALIDA = "Escolha uma cor válida.";

    public Cores {
        fundo = minusculas(fundo);
        papel = minusculas(papel);
        faixa = minusculas(faixa);
        botao = minusculas(botao);
        preco = minusculas(preco);
        texto = minusculas(texto);
        contorno = minusculas(contorno);
        abertura = minusculas(abertura);
    }

    private static String minusculas(String cor) {
        return cor == null ? null : cor.toLowerCase(Locale.ROOT);
    }
}
