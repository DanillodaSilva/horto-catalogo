package br.com.horto.endereco;

/** Aparência com a versão, usada só na administração. */
public record VisualDados(Modelo modelo, Cores cores, Letra letra, int cantos, String capaId, String logoId,
        String frase, String apoio, String sobre, int versao) {

    public Visual semVersao() {
        return new Visual(modelo, cores, letra, cantos, capaId, logoId, frase, apoio, sobre);
    }
}
