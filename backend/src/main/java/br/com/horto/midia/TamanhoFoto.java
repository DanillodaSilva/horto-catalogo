package br.com.horto.midia;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

enum TamanhoFoto {
    PEQUENA("pequena", 480), MEDIA("media", 800), GRANDE("grande", 1200), LOGO("logo", 240);

    private final String nome;
    private final int maiorLado;

    TamanhoFoto(String nome, int maiorLado) {
        this.nome = nome;
        this.maiorLado = maiorLado;
    }

    /** Do maior para o menor. */
    static List<TamanhoFoto> de(TipoMidia tipo) {
        return tipo == TipoMidia.LOGO ? List.of(LOGO) : List.of(GRANDE, MEDIA, PEQUENA);
    }

    static Optional<TamanhoFoto> porNome(String nome) {
        return Arrays.stream(values()).filter(tamanho -> tamanho.nome.equals(nome)).findFirst();
    }

    String nome() {
        return nome;
    }

    int maiorLado() {
        return maiorLado;
    }
}
