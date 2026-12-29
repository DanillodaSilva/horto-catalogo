package br.com.horto.admin;

import br.com.horto.comum.web.SemControle;
import br.com.horto.comum.web.Textos;
import br.com.horto.endereco.Cores;
import br.com.horto.endereco.Letra;
import br.com.horto.endereco.Modelo;
import br.com.horto.endereco.Visual;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

record VisualEntrada(
        @NotNull(message = Mensagens.MODELO) Modelo modelo,
        @NotNull(message = Mensagens.CORES) @Valid Cores cores,
        @NotNull(message = "Escolha a letra dos títulos.") Letra letra,
        @NotNull(message = CANTOS) @Min(value = 0, message = CANTOS) @Max(value = 26, message = CANTOS) Integer cantos,
        String capaId,
        String logoId,
        @NotNull(message = "Escreva uma frase de abertura.")
        @Size(max = 60, message = "Use até 60 caracteres.") @SemControle String frase,
        @Size(max = 120, message = "Use até 120 caracteres.") @SemControle String apoio,
        @Size(max = 300, message = "Use até 300 caracteres.") @SemControle(quebras = true) String sobre,
        @NotNull(message = Mensagens.VERSAO) Integer versao) {

    private static final String CANTOS = "Use um número de 0 a 26.";

    VisualEntrada {
        capaId = Textos.limpar(capaId);
        logoId = Textos.limpar(logoId);
        frase = Textos.limpar(frase);
        apoio = Textos.limpar(apoio);
        sobre = Textos.limpar(sobre);
    }

    Visual visual() {
        return new Visual(modelo, cores, letra, cantos, capaId, logoId, frase, apoio, sobre);
    }
}
