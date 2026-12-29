package br.com.horto.endereco;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalTime;
import java.util.EnumSet;
import java.util.Set;

/**
 * A coluna {@code proximo_pedido} fica de fora e {@code status} não é regravado de propósito: salvar os
 * dados da loja durante um pedido devolveria o valor antigo.
 */
@Entity
@Table(name = "loja")
class Loja {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(updatable = false)
    private String slug;

    private String nome;
    private String cidade;
    private String whatsapp;

    @Enumerated(EnumType.STRING)
    @Column(updatable = false)
    private StatusLoja status;

    private boolean fazRetirada;
    private boolean fazEntrega;

    @Convert(converter = ConversorDiasSemana.class)
    private Set<DiaSemana> diasSemana;

    private int antecedenciaDias;
    private LocalTime horaLimite;
    private int versao;

    @Column(updatable = false)
    private Instant criadaEm;

    protected Loja() {}

    Loja(NovaLoja nova, Instant agora) {
        slug = nova.slug();
        nome = nova.nome();
        cidade = nova.cidade();
        whatsapp = nova.whatsapp();
        status = StatusLoja.ATIVA;
        fazRetirada = true;
        fazEntrega = true;
        diasSemana = ConversorDiasSemana.emOrdem(EnumSet.range(DiaSemana.SEG, DiaSemana.SAB));
        antecedenciaDias = 1;
        horaLimite = LocalTime.of(14, 0);
        criadaEm = agora;
    }

    void alterar(DadosLoja dados) {
        nome = dados.nome();
        cidade = dados.cidade();
        whatsapp = dados.whatsapp();
        versao++;
    }

    void alterar(DadosAtendimento atendimento) {
        diasSemana = ConversorDiasSemana.emOrdem(atendimento.diasSemana());
        antecedenciaDias = atendimento.antecedenciaDias();
        horaLimite = atendimento.horaLimite();
        fazRetirada = atendimento.fazRetirada();
        fazEntrega = atendimento.fazEntrega();
        versao++;
    }

    Long id() {
        return id;
    }

    String slug() {
        return slug;
    }

    StatusLoja status() {
        return status;
    }

    int versao() {
        return versao;
    }

    LojaDados dados() {
        return new LojaDados(id, slug, nome, cidade, whatsapp, status, fazRetirada, fazEntrega, diasSemana,
                antecedenciaDias, horaLimite, versao);
    }
}
