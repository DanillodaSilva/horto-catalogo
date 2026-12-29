package br.com.horto.endereco;

import java.time.LocalTime;
import java.util.Set;

public record LojaDados(long id, String slug, String nome, String cidade, String whatsapp, StatusLoja status,
        boolean fazRetirada, boolean fazEntrega, Set<DiaSemana> diasSemana, int antecedenciaDias,
        LocalTime horaLimite, int versao) {

    public boolean pausada() {
        return status == StatusLoja.PAUSADA;
    }
}
