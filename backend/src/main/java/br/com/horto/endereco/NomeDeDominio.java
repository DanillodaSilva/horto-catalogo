package br.com.horto.endereco;

import br.com.horto.comum.erro.ErroApi;
import java.net.IDN;
import java.util.Locale;
import java.util.regex.Pattern;

/** Trata o domínio digitado na administração. */
final class NomeDeDominio {

    private static final Pattern ESQUEMA = Pattern.compile("^https?://");
    private static final Pattern IPV4 = Pattern.compile("\\d{1,3}(\\.\\d{1,3}){3}(:\\d+)?");
    private static final Pattern FORMATO = Pattern.compile(
            "([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])");
    /** Cabe "www." na frente sem passar do limite de 253. */
    private static final int MAXIMO = 249;

    private NomeDeDominio() {}

    static String normalizar(String digitado, String dominioBase) {
        String nome = digitado == null ? "" : digitado.strip().toLowerCase(Locale.ROOT);
        nome = ESQUEMA.matcher(nome).replaceFirst("").split("[/?#]", 2)[0];
        if (nome.startsWith("[") || nome.chars().filter(c -> c == ':').count() > 1
                || IPV4.matcher(nome).matches()) {
            throw proibido();
        }
        if (nome.endsWith(".")) {
            nome = nome.substring(0, nome.length() - 1);
        }
        while (nome.startsWith("www.")) {
            nome = nome.substring(4);
        }
        if (dentroDe(nome, "localhost") || dentroDe(nome, dominioBase)) {
            throw proibido();
        }
        try {
            nome = IDN.toASCII(nome).toLowerCase(Locale.ROOT);
        } catch (IllegalArgumentException e) {
            throw semFormato();
        }
        if (nome.length() > MAXIMO || !FORMATO.matcher(nome).matches()) {
            throw semFormato();
        }
        // De novo: letras de largura diferente só viram ASCII na conversão acima.
        if (dentroDe(nome, "localhost") || dentroDe(nome, dominioBase)) {
            throw proibido();
        }
        return nome;
    }

    private static boolean dentroDe(String nome, String pai) {
        return nome.equals(pai) || nome.endsWith("." + pai);
    }

    private static ErroApi proibido() {
        return ErroApi.campo("dominio", "Este endereço não pode ser usado. Escreva o domínio do horto.");
    }

    private static ErroApi semFormato() {
        return ErroApi.campo("dominio", "Escreva como hortodoexemplo.com.br.");
    }
}
