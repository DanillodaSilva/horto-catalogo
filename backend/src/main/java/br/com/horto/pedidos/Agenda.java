package br.com.horto.pedidos;

import br.com.horto.comum.tempo.Relogio;
import br.com.horto.endereco.LojaDados;
import java.time.LocalDateTime;
import org.springframework.stereotype.Component;

/** As datas de uma loja neste momento. */
@Component
class Agenda {

    private final Relogio relogio;

    Agenda(Relogio relogio) {
        this.relogio = relogio;
    }

    DatasPedido de(LojaDados loja) {
        // Uma leitura só do relógio: duas poderiam cair em lados diferentes da meia-noite.
        LocalDateTime agora = LocalDateTime.ofInstant(relogio.agora(), relogio.fuso());
        return CalculadoraDeDatas.calcular(agora.toLocalDate(), agora.toLocalTime(), loja.antecedenciaDias(),
                loja.horaLimite(), loja.diasSemana());
    }
}
