package br.com.horto.midia;

import br.com.horto.comum.portas.UsoDeMidia;
import br.com.horto.comum.tempo.Relogio;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Limit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Apaga por dia as fotos enviadas há mais de 24 horas que ninguém usa. */
@Component
class LimpezaDeFotos {

    private static final Logger log = LoggerFactory.getLogger(LimpezaDeFotos.class);
    private static final Duration PRAZO = Duration.ofHours(24);
    private static final int LOTE = 500;

    private final MidiaRepositorio midias;
    private final ArquivosDeFoto arquivos;
    private final Relogio relogio;
    private final List<UsoDeMidia> usos;

    LimpezaDeFotos(MidiaRepositorio midias, ArquivosDeFoto arquivos, Relogio relogio, List<UsoDeMidia> usos) {
        this.midias = midias;
        this.arquivos = arquivos;
        this.relogio = relogio;
        this.usos = usos;
    }

    @Scheduled(cron = "0 30 3 * * *", zone = Relogio.FUSO)
    void limpar() {
        // Sem ninguém para dizer o que está em uso, apagar seria um chute.
        if (usos.isEmpty()) {
            return;
        }
        Instant limite = relogio.agora().minus(PRAZO);
        String ultimo = "";
        int apagadas = 0;
        List<Midia> lote;
        do {
            lote = midias.antigas(limite, ultimo, Limit.of(LOTE));
            Set<String> emUso = emUso(lote.stream().map(Midia::id).toList());
            for (Midia midia : lote) {
                ultimo = midia.id();
                if (!emUso.contains(midia.id()) && apagar(midia)) {
                    apagadas++;
                }
            }
        } while (lote.size() == LOTE);
        log.info("Limpeza de fotos: {} sem uso apagadas.", apagadas);
    }

    private Set<String> emUso(List<String> ids) {
        Set<String> emUso = new HashSet<>();
        if (!ids.isEmpty()) {
            usos.forEach(uso -> emUso.addAll(uso.emUso(ids)));
        }
        return emUso;
    }

    /** O banco recusa se a foto passou a ser usada agora; os arquivos só saem depois da linha. */
    private boolean apagar(Midia midia) {
        try {
            midias.deleteById(midia.id());
        } catch (DataIntegrityViolationException e) {
            return false;
        }
        arquivos.apagar(midia);
        return true;
    }
}
