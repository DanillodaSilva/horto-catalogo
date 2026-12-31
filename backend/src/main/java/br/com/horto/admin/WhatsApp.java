package br.com.horto.admin;

final class WhatsApp {

    static final String FORMATO = "55\\d{10,11}";

    private WhatsApp() {}

    /** Só dígitos, com o 55 do Brasil na frente quando vier apenas DDD e número. */
    static String normalizar(String digitado) {
        if (digitado == null) {
            return "";
        }
        String digitos = digitado.replaceAll("[^0-9]", "");
        return digitos.length() == 10 || digitos.length() == 11 ? "55" + digitos : digitos;
    }
}
