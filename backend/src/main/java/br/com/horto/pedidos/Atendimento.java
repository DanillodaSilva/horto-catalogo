package br.com.horto.pedidos;

import br.com.horto.endereco.DiaSemana;
import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/** {@code primeiraData} é a que o cliente vê agora, com o que está salvo. */
record Atendimento(List<DiaSemana> diasSemana, int antecedenciaDias,
        @JsonFormat(pattern = "HH:mm") LocalTime horaLimite, boolean fazRetirada, boolean fazEntrega, int versao,
        LocalDate primeiraData) {}
