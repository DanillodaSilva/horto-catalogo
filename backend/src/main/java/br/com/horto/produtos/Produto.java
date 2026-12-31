package br.com.horto.produtos;

import br.com.horto.comum.portas.Categoria;
import br.com.horto.comum.portas.CorDaFlor;
import br.com.horto.comum.portas.Luz;
import br.com.horto.comum.portas.Ocasiao;
import br.com.horto.comum.portas.ProdutoPublico;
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
import java.time.temporal.ChronoUnit;
import java.util.List;

@Entity
@Table(name = "produto")
class Produto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(updatable = false)
    private Long lojaId;

    private String nome;

    @Enumerated(EnumType.STRING)
    private Categoria categoria;

    private long precoCentavos;
    private String descricao;
    private String tamanho;
    private String cuidados;
    private String midiaId;
    private boolean emFalta;

    @Convert(converter = ConversorDeConjunto.DeOcasioes.class)
    private List<Ocasiao> ocasioes;

    @Convert(converter = ConversorDeConjunto.DeLuz.class)
    private List<Luz> luz;

    @Enumerated(EnumType.STRING)
    private CorDaFlor cor;

    private Instant excluidoEm;
    private int versao;

    @Column(updatable = false)
    private Instant criadoEm;

    protected Produto() {}

    Produto(long lojaId, ProdutoEntrada entrada, Instant agora) {
        this.lojaId = lojaId;
        copiar(entrada);
        // A mesma precisão do banco, para a resposta não mudar na leitura seguinte.
        criadoEm = agora.truncatedTo(ChronoUnit.MICROS);
    }

    void alterar(ProdutoEntrada entrada) {
        copiar(entrada);
        versao++;
    }

    private void copiar(ProdutoEntrada entrada) {
        nome = entrada.nome();
        categoria = entrada.categoria();
        precoCentavos = entrada.precoCentavos();
        descricao = entrada.descricao();
        tamanho = entrada.tamanho();
        cuidados = entrada.cuidados();
        midiaId = entrada.fotoId();
        ocasioes = ConversorDeConjunto.emOrdem(entrada.ocasioes());
        luz = ConversorDeConjunto.emOrdem(entrada.luz());
        cor = entrada.cor();
    }

    void mudarVenda(boolean aVenda) {
        emFalta = !aVenda;
        versao++;
    }

    /** A linha fica para os pedidos antigos; a foto é solta para a limpeza diária. */
    void excluir(Instant agora) {
        excluidoEm = agora;
        midiaId = null;
        versao++;
    }

    int versao() {
        return versao;
    }

    ProdutoPublico publico() {
        return new ProdutoPublico(id, nome, categoria, precoCentavos, descricao, tamanho, cuidados, midiaId,
                emFalta, ocasioes, luz, cor);
    }

    ProdutoPainel painel() {
        return new ProdutoPainel(id, nome, categoria, precoCentavos, descricao, tamanho, cuidados, midiaId,
                emFalta, ocasioes, luz, cor, versao, criadoEm);
    }

    ProdutoDoPedido doPedido() {
        return new ProdutoDoPedido(id, nome, precoCentavos, emFalta);
    }
}
