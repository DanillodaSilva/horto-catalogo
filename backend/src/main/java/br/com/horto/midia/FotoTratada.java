package br.com.horto.midia;

import java.util.Map;

/** Medidas da maior versão gerada. */
record FotoTratada(FormatoMidia formato, int largura, int altura, Map<TamanhoFoto, byte[]> versoes) {

    long bytes() {
        return versoes.values().stream().mapToLong(versao -> versao.length).sum();
    }
}
