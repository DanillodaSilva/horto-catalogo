package br.com.horto.clube;

/** Valor por mês da assinatura, só com inteiros. O site mostra a mesma conta. */
public final class CalculoDoClube {

    private CalculoDoClube() {}

    public static long mensal(long preco, int descontoSemanal, int descontoQuinzenal, RitmoDoClube ritmo) {
        int desconto = switch (ritmo) {
            case SEMANAL -> descontoSemanal;
            case QUINZENAL -> descontoQuinzenal;
            case MENSAL -> 0;
        };
        // Cada entrega é arredondada antes de multiplicar, com meio centavo para cima.
        long entrega = (preco * (100 - desconto) + 50) / 100;
        return entrega * ritmo.entregasPorMes();
    }
}
