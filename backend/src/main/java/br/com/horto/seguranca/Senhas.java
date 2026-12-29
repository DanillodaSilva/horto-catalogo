package br.com.horto.seguranca;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
class Senhas {

    static final int MINIMO = 10;
    static final int MAXIMO = 72;

    /** Sem 0, O, 1, l e I, que se confundem na hora de copiar. */
    private static final String LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    private static final int TAMANHO_PROVISORIA = 16;

    private final PasswordEncoder codificador;
    private final SecureRandom sorteio = new SecureRandom();
    private final String hashSemDono;

    Senhas(PasswordEncoder codificador) {
        this.codificador = codificador;
        this.hashSemDono = codificador.encode(gerarProvisoria());
    }

    String gerarProvisoria() {
        return sorteio.ints(TAMANHO_PROVISORIA, 0, LETRAS.length())
                .collect(StringBuilder::new, (texto, i) -> texto.append(LETRAS.charAt(i)), StringBuilder::append)
                .toString();
    }

    String codificar(String senha) {
        return codificador.encode(senha);
    }

    /** O bcrypt ignora o que passa de 72 bytes, então uma senha maior nunca pode ser aceita. */
    boolean confere(String senha, String hash) {
        if (bytes(senha) > MAXIMO) {
            compararComNada();
            return false;
        }
        return codificador.matches(senha, hash);
    }

    /** Gasta o mesmo tempo de uma conferência real, para a demora não revelar se o e-mail existe. */
    void compararComNada() {
        codificador.matches("x", hashSemDono);
    }

    static int bytes(String senha) {
        return senha.getBytes(StandardCharsets.UTF_8).length;
    }
}
