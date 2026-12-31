package br.com.horto.clube;

import java.util.List;

/** Oferta de assinatura como o site a recebe. */
public record ClubePublico(List<TamanhoOferecido> tamanhos, int descontoSemanal, int descontoQuinzenal) {}
