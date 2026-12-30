package br.com.horto.clube;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/** Assinatura de flores da loja. A linha só existe depois da primeira gravação. */
@Entity
@Table(name = "clube")
class Clube {

    @Id
    private Long lojaId;

    private boolean ativo;
    private int descontoSemanal;
    private int descontoQuinzenal;
    private int versao;

    @ElementCollection
    @CollectionTable(name = "clube_tamanho", joinColumns = @JoinColumn(name = "loja_id"))
    private List<TamanhoOferecido> tamanhos = new ArrayList<>();

    protected Clube() {}

    Clube(long lojaId) {
        this.lojaId = lojaId;
    }

    /** Já na primeira gravação passa a 1: com 0, um segundo envio simultâneo não seria recusado. */
    void alterar(ClubeEntrada entrada) {
        ativo = entrada.ativo();
        descontoSemanal = entrada.descontoSemanal();
        descontoQuinzenal = entrada.descontoQuinzenal();
        tamanhos.clear();
        entrada.tamanhos().forEach(t ->
                tamanhos.add(new TamanhoOferecido(t.tamanho(), t.nome(), t.apoio(), t.precoCentavos())));
        versao++;
    }

    int versao() {
        return versao;
    }

    ClubePainel painel() {
        return new ClubePainel(ativo, descontoSemanal, descontoQuinzenal, emOrdem(), versao);
    }

    ClubePublico publico() {
        return ativo && !tamanhos.isEmpty()
                ? new ClubePublico(emOrdem(), descontoSemanal, descontoQuinzenal) : null;
    }

    Optional<ValorDoClube> valor(TamanhoDoClube tamanho, RitmoDoClube ritmo) {
        return ativo ? tamanhos.stream().filter(t -> t.tamanho() == tamanho).findFirst()
                .map(t -> new ValorDoClube(t.nome(),
                        CalculoDoClube.mensal(t.precoCentavos(), descontoSemanal, descontoQuinzenal, ritmo)))
                : Optional.empty();
    }

    private List<TamanhoOferecido> emOrdem() {
        return tamanhos.stream().sorted(Comparator.comparing(TamanhoOferecido::tamanho)).toList();
    }
}
