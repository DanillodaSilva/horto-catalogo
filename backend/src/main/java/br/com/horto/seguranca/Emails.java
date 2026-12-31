package br.com.horto.seguranca;

import java.util.Locale;

final class Emails {

    private Emails() {}

    /**
     * Todo e-mail cadastrado usa só letras, números e sinais comuns. O banco ignora acentos e caracteres
     * invisíveis ao comparar, então qualquer outro caractere acharia a conta de um e-mail diferente.
     */
    static boolean podeTerConta(String normalizado) {
        return normalizado.chars().allMatch(c -> c > ' ' && c < 0x7f);
    }

    static String normalizar(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
