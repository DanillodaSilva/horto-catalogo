package br.com.horto.comum;

import java.util.Locale;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Configuração sem segredo. As senhas ficam fora daqui para nunca saírem em um toString. */
@ConfigurationProperties("app")
public record PropriedadesApp(String nome, String commit, String dominioBase, String ipPublico,
        String midiaPasta, Url url) {

    public PropriedadesApp {
        dominioBase = dominioBase.strip().toLowerCase(Locale.ROOT);
        ipPublico = ipPublico.strip();
        url = url == null ? new Url("https", "") : url;
    }

    public record Url(String esquema, String porta) {}

    /** Endereço completo de um host, com esquema e porta. */
    public String enderecoDe(String host) {
        String porta = url.porta() == null || url.porta().isBlank() ? "" : ":" + url.porta();
        return url.esquema() + "://" + host + porta;
    }
}
