package br.com.horto.comum;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** O que decide se há envio. Usuário e senha ficam só em {@code spring.mail}. */
@ConfigurationProperties("app.email")
public record PropriedadesEmail(String host, String remetente) {

    public PropriedadesEmail {
        host = host == null ? "" : host.strip();
        remetente = remetente == null ? "" : remetente.strip();
    }

    /** O {@code JavaMailSender} existe mesmo sem servidor: conferir aqui antes de enviar. */
    public boolean ligado() {
        return !host.isEmpty() && !remetente.isEmpty();
    }
}
