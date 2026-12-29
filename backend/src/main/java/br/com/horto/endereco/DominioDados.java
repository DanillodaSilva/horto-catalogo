package br.com.horto.endereco;

import java.time.Instant;

public record DominioDados(String dominio, StatusDominio status, Instant verificadoEm) {}
