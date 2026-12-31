package br.com.horto.midia;

import org.springframework.http.MediaType;

enum FormatoMidia {
    JPEG("jpg", MediaType.IMAGE_JPEG), PNG("png", MediaType.IMAGE_PNG);

    private final String extensao;
    private final MediaType tipo;

    FormatoMidia(String extensao, MediaType tipo) {
        this.extensao = extensao;
        this.tipo = tipo;
    }

    String extensao() {
        return extensao;
    }

    MediaType tipo() {
        return tipo;
    }
}
