package br.com.horto.midia;

import br.com.horto.comum.PropriedadesApp;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/** Pasta das fotos. Os nomes vêm sempre do banco, nunca do endereço acessado. */
@Component
class ArquivosDeFoto {

    private static final Logger log = LoggerFactory.getLogger(ArquivosDeFoto.class);

    private final Path pasta;

    ArquivosDeFoto(PropriedadesApp app) {
        this.pasta = Path.of(app.midiaPasta()).toAbsolutePath().normalize();
    }

    /** Grava ao lado e só então move, para ninguém receber uma foto pela metade. */
    void gravar(Midia midia, Map<TamanhoFoto, byte[]> versoes) {
        try {
            Files.createDirectories(pasta.resolve(String.valueOf(midia.lojaId())));
            for (Map.Entry<TamanhoFoto, byte[]> versao : versoes.entrySet()) {
                Path destino = caminho(midia, versao.getKey());
                Path temporario = destino.resolveSibling(destino.getFileName() + ".tmp");
                try {
                    Files.write(temporario, versao.getValue());
                    Files.move(temporario, destino, StandardCopyOption.ATOMIC_MOVE);
                } finally {
                    Files.deleteIfExists(temporario);
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    void apagar(Midia midia) {
        for (TamanhoFoto tamanho : TamanhoFoto.de(midia.tipo())) {
            try {
                Files.deleteIfExists(caminho(midia, tamanho));
            } catch (IOException e) {
                log.warn("Não deu para apagar um arquivo da foto {}: {}", midia.id(), e.getClass().getSimpleName());
            }
        }
    }

    Path caminho(Midia midia, TamanhoFoto tamanho) {
        return pasta.resolve(String.valueOf(midia.lojaId()))
                .resolve(midia.id() + "-" + tamanho.nome() + "." + midia.formato().extensao());
    }
}
