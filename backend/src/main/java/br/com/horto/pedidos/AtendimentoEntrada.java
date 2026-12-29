package br.com.horto.pedidos;

import br.com.horto.endereco.DadosAtendimento;
import br.com.horto.endereco.DiaSemana;
import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.LocalTime;
import java.util.Set;

record AtendimentoEntrada(
        @NotEmpty(message = DIAS) Set<@NotNull(message = DIAS) DiaSemana> diasSemana,
        @NotNull(message = ANTECEDENCIA) @Min(value = 0, message = ANTECEDENCIA)
        @Max(value = 30, message = ANTECEDENCIA) Integer antecedenciaDias,
        @NotNull(message = "Escolha a hora limite.") @JsonFormat(pattern = "HH:mm") LocalTime horaLimite,
        @NotNull(message = RECEBE) Boolean fazRetirada,
        @NotNull(message = RECEBE) Boolean fazEntrega,
        @NotNull(message = "Atualize a página.") Integer versao) {

    static final String RECEBE = "Deixe ligada a retirada, a entrega ou as duas.";
    private static final String DIAS = "Marque pelo menos um dia de trabalho.";
    private static final String ANTECEDENCIA = "Use um número de 0 a 30.";

    DadosAtendimento dados() {
        return new DadosAtendimento(diasSemana, antecedenciaDias, horaLimite, fazRetirada, fazEntrega);
    }
}
