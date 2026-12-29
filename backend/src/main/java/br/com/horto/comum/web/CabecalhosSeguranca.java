package br.com.horto.comum.web;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

@Component
public class CabecalhosSeguranca {

    /** Estilo inline fica liberado porque os avisos e diálogos criam {@code <style>} ao rodar. */
    private static final String CSP = String.join("; ",
            "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
            "img-src 'self' blob: data:", "font-src 'self'", "connect-src 'self'", "form-action 'self'",
            "base-uri 'none'", "frame-ancestors 'none'", "object-src 'none'");

    private final boolean prod;

    public CabecalhosSeguranca(Environment ambiente) {
        this.prod = ambiente.acceptsProfiles(Profiles.of("prod"));
    }

    public void aplicar(HttpServletResponse resposta) {
        resposta.setHeader("Content-Security-Policy", CSP);
        resposta.setHeader("X-Content-Type-Options", "nosniff");
        resposta.setHeader("Referrer-Policy", "same-origin");
        if (prod) {
            resposta.setHeader("Strict-Transport-Security", "max-age=31536000");
        }
    }
}
