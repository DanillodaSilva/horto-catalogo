package br.com.horto.clube;

public enum RitmoDoClube {
    SEMANAL(4), QUINZENAL(2), MENSAL(1);

    private final int entregasPorMes;

    RitmoDoClube(int entregasPorMes) {
        this.entregasPorMes = entregasPorMes;
    }

    int entregasPorMes() {
        return entregasPorMes;
    }
}
