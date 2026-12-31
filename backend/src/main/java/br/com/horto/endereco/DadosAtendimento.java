package br.com.horto.endereco;

import java.time.LocalTime;
import java.util.Set;

public record DadosAtendimento(Set<DiaSemana> diasSemana, int antecedenciaDias, LocalTime horaLimite,
        boolean fazRetirada, boolean fazEntrega) {}
