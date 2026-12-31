package br.com.horto.comum.portas;

/** Movimento do mês atual em São Paulo: pedidos recebidos e pedidos marcados como vendidos. */
public record MesDaLoja(long pedidos, long vendas) {

    public static final MesDaLoja VAZIO = new MesDaLoja(0, 0);
}
