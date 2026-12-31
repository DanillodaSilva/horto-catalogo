package br.com.horto.endereco;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "loja_visual")
class LojaVisual {

    @Id
    private Long lojaId;

    @Enumerated(EnumType.STRING)
    private Modelo modelo;

    private String corFundo;
    private String corPapel;
    private String corFaixa;
    private String corBotao;
    private String corPreco;
    private String corTexto;
    private String corContorno;

    @Enumerated(EnumType.STRING)
    private Letra letra;

    private int cantos;
    private String capaId;
    private String logoId;
    private String frase;
    private String apoio;
    private String sobre;
    private int versao;

    protected LojaVisual() {}

    /** Horto novo: letra, cantos e textos de partida; o resto é escolhido na criação. */
    LojaVisual(long lojaId, Modelo modelo, Cores cores) {
        this.lojaId = lojaId;
        copiar(new Visual(modelo, cores, Letra.GILDA, 14, null, null, "Flores para alegrar o dia",
                "Monte sua lista e combine a retirada ou a entrega pelo WhatsApp.", null));
    }

    void alterar(Visual visual) {
        copiar(visual);
        versao++;
    }

    private void copiar(Visual visual) {
        modelo = visual.modelo();
        corFundo = visual.cores().fundo();
        corPapel = visual.cores().papel();
        corFaixa = visual.cores().faixa();
        corBotao = visual.cores().botao();
        corPreco = visual.cores().preco();
        corTexto = visual.cores().texto();
        corContorno = visual.cores().contorno();
        letra = visual.letra();
        cantos = visual.cantos();
        capaId = visual.capaId();
        logoId = visual.logoId();
        frase = visual.frase();
        apoio = visual.apoio();
        sobre = visual.sobre();
    }

    Long lojaId() {
        return lojaId;
    }

    int versao() {
        return versao;
    }

    VisualDados dados() {
        Cores cores = new Cores(corFundo, corPapel, corFaixa, corBotao, corPreco, corTexto, corContorno);
        return new VisualDados(modelo, cores, letra, cantos, capaId, logoId, frase, apoio, sobre, versao);
    }
}
