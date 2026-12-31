package br.com.horto.endereco;

/** Estilo da loja, com o que um horto novo recebe antes de alguém escolher. */
public enum Modelo {
    PETALA(Letra.ITALIANA, 18, CampoExtra.OCASIOES, "Dê flores que ninguém esquece",
            "Buquês montados à mão, um por vez, com o cartão escrito do seu jeito."),
    MATA(Letra.QUICKSAND, 26, CampoExtra.LUZ, "Traga o mato para casa",
            "Plantas em vaso, prontas para viver com você."),
    CORES(Letra.GILDA, 18, CampoExtra.COR, "Que cor tem o seu dia?",
            "Toque em uma cor. A gente mostra a flor."),
    TRACO(Letra.POIRET, 26, null, "Pouca flor, muito gesto",
            "Hastes escolhidas uma a uma, para casas pequenas e dias grandes."),
    NOITE(Letra.TILTNEON, 10, null, "Flores para depois do sol",
            "Passe a luz pelo escuro. Achou uma flor? Toque nela."),
    RODA(Letra.SHRIKHAND, 26, null, "Gira a flor, sai um buquê",
            "Não sabe o que escolher? Deixe a flor decidir.");

    private final Letra letra;
    private final int cantos;
    private final CampoExtra campoExtra;
    private final String frase;
    private final String apoio;

    Modelo(Letra letra, int cantos, CampoExtra campoExtra, String frase, String apoio) {
        this.letra = letra;
        this.cantos = cantos;
        this.campoExtra = campoExtra;
        this.frase = frase;
        this.apoio = apoio;
    }

    public Letra letraPadrao() {
        return letra;
    }

    public int cantosPadrao() {
        return cantos;
    }

    public String frasePadrao() {
        return frase;
    }

    public String apoioPadrao() {
        return apoio;
    }

    /** Nulo nos estilos que não usam marcação nos produtos. */
    public CampoExtra campoExtra() {
        return campoExtra;
    }
}
