package br.com.horto.endereco;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "loja_dominio")
class LojaDominio {

    @Id
    private Long lojaId;

    private String dominio;

    @Enumerated(EnumType.STRING)
    private StatusDominio status;

    private Instant verificadoEm;

    /** Volta a zero quando o domínio é trocado. */
    private int conferenciasErradas;

    protected LojaDominio() {}

    LojaDominio(long lojaId, String dominio) {
        this.lojaId = lojaId;
        this.dominio = dominio;
        this.status = StatusDominio.PENDENTE;
    }

    Long lojaId() {
        return lojaId;
    }

    String dominio() {
        return dominio;
    }

    DominioDados dados() {
        return new DominioDados(dominio, status, verificadoEm);
    }
}
