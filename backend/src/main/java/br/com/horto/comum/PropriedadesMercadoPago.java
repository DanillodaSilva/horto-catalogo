package br.com.horto.comum;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Conta do dono no Mercado Pago. Sem variável nenhuma, fica desligado. */
@ConfigurationProperties("app.mercado-pago")
public record PropriedadesMercadoPago(Modo modo, String accessToken, String webhookSegredo, String url) {

    public static final String URL_OFICIAL = "https://api.mercadopago.com";

    public enum Modo { DESLIGADO, SIMULADO, REAL }

    public PropriedadesMercadoPago {
        modo = modo == null ? Modo.DESLIGADO : modo;
        accessToken = accessToken == null ? "" : accessToken.strip();
        webhookSegredo = webhookSegredo == null ? "" : webhookSegredo.strip();
        url = url == null || url.isBlank() ? URL_OFICIAL : url.strip();
    }

    /** Desligado, ninguém é cobrado, avisado nem fechado. */
    public boolean ligado() {
        return modo != Modo.DESLIGADO;
    }

    /** Sem os segredos, para nunca saírem em log. */
    @Override
    public String toString() {
        return "PropriedadesMercadoPago[modo=" + modo + ", url=" + url + "]";
    }
}
