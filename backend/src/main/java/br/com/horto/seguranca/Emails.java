package br.com.horto.seguranca;

import java.util.Locale;

final class Emails {

    private Emails() {}

    static String normalizar(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
