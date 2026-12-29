package br.com.horto.comum.limite;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.tempo.Relogio;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Component;

/** Contagem por janela fixa, só em memória: nenhuma chave (IP, loja) é gravada. */
@Component
public class LimiteUso {

    private static final Duration JANELA_MAXIMA = Duration.ofHours(1);

    private final Relogio relogio;
    private final Cache<String, Janela> janelas = Caffeine.newBuilder()
            .maximumSize(100_000)
            .expireAfterWrite(JANELA_MAXIMA)
            .build();

    public LimiteUso(Relogio relogio) {
        this.relogio = relogio;
    }

    /** Conta mais um uso e recusa o que passar de {@code max} dentro da janela (até 1 hora). */
    public void exigir(String regra, String chave, int max, Duration janela, CodigoErro erro) {
        if (janela.compareTo(JANELA_MAXIMA) > 0) {
            throw new IllegalArgumentException("Janela maior que o tempo de guarda");
        }
        Instant agora = relogio.agora();
        Janela atual = janelas.asMap().compute(regra + "|" + chave, (k, anterior) ->
                anterior == null || !agora.isBefore(anterior.fim())
                        ? new Janela(agora.plus(janela), 1)
                        : new Janela(anterior.fim(), Math.min(anterior.usos() + 1, max + 1)));
        if (atual.usos() > max) {
            throw new ErroApi(erro);
        }
    }

    private record Janela(Instant fim, int usos) {}
}
