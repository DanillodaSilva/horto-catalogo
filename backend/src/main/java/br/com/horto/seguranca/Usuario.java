package br.com.horto.seguranca;

import br.com.horto.comum.sessao.Papel;
import br.com.horto.comum.sessao.UsuarioSessao;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Depois de criado, só muda por {@code UPDATE} direto, para não regravar a contagem de tentativas. */
@Entity
@Table(name = "usuario")
class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long lojaId;

    @Enumerated(EnumType.STRING)
    private Papel papel;

    private String email;
    private String senhaHash;
    private boolean trocarSenha;
    private int tentativas;
    private Instant bloqueadoAte;

    protected Usuario() {}

    private Usuario(Papel papel, Long lojaId, String email, String senhaHash, boolean trocarSenha) {
        this.papel = papel;
        this.lojaId = lojaId;
        this.email = email;
        this.senhaHash = senhaHash;
        this.trocarSenha = trocarSenha;
    }

    static Usuario administrador(String email, String senhaHash) {
        return new Usuario(Papel.ADMIN, null, email, senhaHash, false);
    }

    static Usuario daLoja(long lojaId, String email, String senhaHash) {
        return new Usuario(Papel.LOJA, lojaId, email, senhaHash, true);
    }

    UsuarioSessao sessao() {
        return new UsuarioSessao(id, lojaId, papel, trocarSenha);
    }

    Long id() {
        return id;
    }

    Long lojaId() {
        return lojaId;
    }

    Papel papel() {
        return papel;
    }

    String email() {
        return email;
    }

    String senhaHash() {
        return senhaHash;
    }

    boolean trocarSenha() {
        return trocarSenha;
    }

    int tentativas() {
        return tentativas;
    }

    Instant bloqueadoAte() {
        return bloqueadoAte;
    }
}
