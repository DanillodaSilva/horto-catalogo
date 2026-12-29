package br.com.horto.endereco;

/** Aparência da loja como o site a recebe. */
public record Visual(Modelo modelo, Cores cores, Letra letra, int cantos, String capaId, String logoId,
        String frase, String apoio, String sobre) {}
