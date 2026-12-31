package br.com.horto.midia;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "midia")
class Midia {

    @Id
    private String id;

    private Long lojaId;

    @Enumerated(EnumType.STRING)
    private TipoMidia tipo;

    @Enumerated(EnumType.STRING)
    private FormatoMidia formato;

    private int largura;
    private int altura;
    private long bytes;
    private Instant criadaEm;

    protected Midia() {}

    Midia(String id, long lojaId, TipoMidia tipo, FotoTratada foto, Instant agora) {
        this.id = id;
        this.lojaId = lojaId;
        this.tipo = tipo;
        this.formato = foto.formato();
        this.largura = foto.largura();
        this.altura = foto.altura();
        this.bytes = foto.bytes();
        this.criadaEm = agora;
    }

    String id() {
        return id;
    }

    long lojaId() {
        return lojaId;
    }

    TipoMidia tipo() {
        return tipo;
    }

    FormatoMidia formato() {
        return formato;
    }
}
