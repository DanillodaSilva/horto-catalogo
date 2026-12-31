package br.com.horto.seguranca;

import br.com.horto.comum.sessao.Papel;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** Cria o administrador na primeira partida. Se já existir um, as variáveis são ignoradas. */
@Component
class AdministradorInicial implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdministradorInicial.class);

    private final UsuarioRepositorio usuarios;
    private final Senhas senhas;
    private final String email;
    private final String senha;

    AdministradorInicial(UsuarioRepositorio usuarios, Senhas senhas, @Value("${app.admin-email}") String email,
            @Value("${app.admin-senha-inicial}") String senha) {
        this.usuarios = usuarios;
        this.senhas = senhas;
        this.email = Emails.normalizar(email);
        this.senha = senha;
    }

    @Override
    public void run(ApplicationArguments argumentos) {
        if (usuarios.existsByPapel(Papel.ADMIN)) {
            return;
        }
        int bytes = Senhas.bytes(senha);
        if (bytes < Senhas.MINIMO || bytes > Senhas.MAXIMO) {
            throw new IllegalStateException("ADMIN_SENHA_INICIAL precisa ter de 10 a 72 bytes.");
        }
        if (!email.contains("@") || !Emails.podeTerConta(email) || email.length() > 160 || usuarios.existsByEmail(email)) {
            throw new IllegalStateException("ADMIN_EMAIL não é válido ou já está em uso por um horto.");
        }
        usuarios.saveAndFlush(Usuario.administrador(email, senhas.codificar(senha)));
        log.info("Administrador inicial criado.");
    }
}
