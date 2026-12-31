package br.com.horto.endereco;

import br.com.horto.comum.erro.ErroApi;
import java.util.Set;
import java.util.regex.Pattern;

/** Primeira parte do endereço incluso da loja. */
final class Slug {

    private static final Pattern FORMATO = Pattern.compile("[a-z0-9]{3,40}");
    private static final Set<String> RESERVADOS = Set.of("admin", "painel", "www", "api", "app", "midia",
            "mail", "ftp", "static", "cdn", "suporte", "status", "teste", "dev");

    private Slug() {}

    static boolean valido(String slug) {
        return FORMATO.matcher(slug).matches() && !RESERVADOS.contains(slug);
    }

    static void conferir(String slug) {
        if (slug == null || slug.length() < 3) {
            throw ErroApi.campo("slug", "Use pelo menos 3 letras ou números.");
        }
        if (!FORMATO.matcher(slug).matches()) {
            throw ErroApi.campo("slug", "Use até 40 letras minúsculas ou números, sem acento nem espaço.");
        }
        if (RESERVADOS.contains(slug)) {
            throw ErroApi.campo("slug", "Este endereço é reservado pelo sistema. Escolha outro.");
        }
    }
}
