package br.com.horto.comum.sessao;

import java.io.Serial;
import java.io.Serializable;
import org.springframework.security.core.AuthenticatedPrincipal;

/** Quem está conectado. Fica gravado na sessão, por isso é pequeno e não leva o e-mail. */
public record UsuarioSessao(long usuarioId, Long lojaId, Papel papel, boolean trocarSenha)
        implements AuthenticatedPrincipal, Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    @Override
    public String getName() {
        return nomeDe(usuarioId);
    }

    public static String nomeDe(long usuarioId) {
        return "u" + usuarioId;
    }
}
