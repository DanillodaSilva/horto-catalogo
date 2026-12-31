package br.com.horto.admin;

import br.com.horto.endereco.StatusLoja;
import java.util.List;

record HortosAdmin(Resumo resumo, List<HortoResumo> hortos) {

    record Resumo(long noAr, long pausados, long pedidosRecebidos, long pedidosNoMes, long vendasNoMes) {}

    static HortosAdmin de(List<HortoResumo> hortos) {
        long pausados = hortos.stream().filter(horto -> horto.status() == StatusLoja.PAUSADA).count();
        long pedidos = hortos.stream().mapToLong(HortoResumo::pedidos).sum();
        return new HortosAdmin(new Resumo(hortos.size() - pausados, pausados, pedidos,
                hortos.stream().mapToLong(HortoResumo::pedidosNoMes).sum(),
                hortos.stream().mapToLong(HortoResumo::vendasNoMes).sum()), hortos);
    }
}
