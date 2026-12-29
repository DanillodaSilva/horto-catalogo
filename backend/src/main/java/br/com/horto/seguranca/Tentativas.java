package br.com.horto.seguranca;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.tempo.Relogio;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import org.springframework.stereotype.Component;

/**
 * Bloqueio de 15 minutos depois de 5 erros. Para e-mail sem conta a contagem fica só em memória, por
 * hash, e o resultado é igual: a resposta não revela quais e-mails existem.
 */
@Component
class Tentativas {

    static final int MAXIMO = 5;
    static final Duration BLOQUEIO = Duration.ofMinutes(15);

    private final UsuarioRepositorio usuarios;
    private final Relogio relogio;
    private final Cache<String, SemConta> semConta = Caffeine.newBuilder()
            .maximumSize(10_000)
            .expireAfterWrite(Duration.ofDays(1))
            .build();

    Tentativas(UsuarioRepositorio usuarios, Relogio relogio) {
        this.usuarios = usuarios;
        this.relogio = relogio;
    }

    void exigirLivre(Usuario usuario) {
        if (usuario.bloqueadoAte() == null) {
            return;
        }
        if (relogio.agora().isBefore(usuario.bloqueadoAte())) {
            throw new ErroApi(CodigoErro.LOGIN_BLOQUEADO);
        }
        usuarios.zerarErros(usuario.id());
    }

    void somarErro(Usuario usuario) {
        usuarios.somarErro(usuario.id(), MAXIMO, relogio.agora().plus(BLOQUEIO));
    }

    void zerar(Usuario usuario) {
        if (usuario.tentativas() > 0 || usuario.bloqueadoAte() != null) {
            usuarios.zerarErros(usuario.id());
        }
    }

    void exigirLivreSemConta(String email) {
        String chave = hash(email);
        SemConta atual = semConta.getIfPresent(chave);
        if (atual == null || atual.bloqueadoAte() == null) {
            return;
        }
        if (relogio.agora().isBefore(atual.bloqueadoAte())) {
            throw new ErroApi(CodigoErro.LOGIN_BLOQUEADO);
        }
        semConta.invalidate(chave);
    }

    void somarErroSemConta(String email) {
        semConta.asMap().compute(hash(email), (chave, atual) -> {
            int erros = atual == null ? 1 : atual.erros() + 1;
            return new SemConta(erros, erros >= MAXIMO ? relogio.agora().plus(BLOQUEIO) : null);
        });
    }

    private static String hash(String email) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(email.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private record SemConta(int erros, Instant bloqueadoAte) {}
}
