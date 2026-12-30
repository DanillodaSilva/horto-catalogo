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
    private String corAbertura;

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

    /** Horto novo: letra, cantos e textos vêm do estilo; o resto é escolhido na criação. */
    LojaVisual(long lojaId, Modelo modelo, Cores cores) {
        this.lojaId = lojaId;
        copiar(new Visual(modelo, cores, modelo.letraPadrao(), modelo.cantosPadrao(), null, null,
                modelo.frasePadrao(), modelo.apoioPadrao(), null));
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
        corAbertura = visual.cores().abertura();
        letra = visual.letra();
        cantos = visual.cantos();
        capaId = visual.capaId();
        logoId = visual.logoId();
        frase = visual.frase();
        apoio = visual.apoio();
        sobre = visual.sobre();
    }

    Modelo modelo() {
        return modelo;
    }

    Long lojaId() {
        return lojaId;
    }

    int versao() {
        return versao;
    }

    VisualDados dados() {
        Cores cores = new Cores(corFundo, corPapel, corFaixa, corBotao, corPreco, corTexto, corContorno,
                corAbertura);
        return new VisualDados(modelo, cores, letra, cantos, capaId, logoId, frase, apoio, sobre, versao);
    }
}
