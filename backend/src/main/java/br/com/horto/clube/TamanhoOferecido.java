package br.com.horto.clube;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

@Embeddable
public record TamanhoOferecido(@Enumerated(EnumType.STRING) TamanhoDoClube tamanho, String nome, String apoio,
        long precoCentavos) {}
