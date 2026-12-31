package br.com.horto.midia;

public enum TipoMidia {
    PRODUTO("fotoId"), CAPA("capaId"), LOGO("logoId");

    private final String campo;

    TipoMidia(String campo) {
        this.campo = campo;
    }

    /** Nome do campo que recebe o id, para marcar o erro no lugar certo. */
    String campo() {
        return campo;
    }
}
