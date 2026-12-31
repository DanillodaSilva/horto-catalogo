package br.com.horto.pedidos;

import br.com.horto.comum.erro.ErroApi;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

record VistosEntrada(@NotNull(message = ATUALIZE) @Size(min = 1, max = 100, message = QUANTOS) List<Long> ids) {

    private static final String ATUALIZE = "Atualize a página.";
    private static final String QUANTOS = "Envie de 1 a 100 pedidos por vez.";

    /** Conferido aqui, e não por anotação em cada item, para o erro marcar {@code ids} e não a posição. */
    List<Long> conferidos() {
        if (ids.stream().anyMatch(id -> id == null || id < 1)) {
            throw ErroApi.campo("ids", ATUALIZE);
        }
        return ids;
    }
}
