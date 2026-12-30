package br.com.horto.admin;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.endereco.Cores;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Contraste entre duas cores pela fórmula da WCAG, sem arredondar. */
final class Contraste {

    private static final double MINIMO = 4.5;
    private static final String ILEGIVEL = "Esta cor deixa o texto difícil de ler.";

    private Contraste() {}

    /** Recusa combinações difíceis de ler. O texto sobre faixa, botão e abertura é calculado. */
    static void exigir(Cores cores) {
        Map<String, String> erros = new LinkedHashMap<>();
        exigir(erros, "cores.texto", cores.texto(), cores.fundo());
        exigir(erros, "cores.texto", cores.texto(), cores.papel());
        exigir(erros, "cores.faixa", textoSobre(cores.faixa(), cores), cores.faixa());
        exigir(erros, "cores.botao", textoSobre(cores.botao(), cores), cores.botao());
        exigir(erros, "cores.abertura", textoSobre(cores.abertura(), cores), cores.abertura());
        exigir(erros, "cores.preco", cores.preco(), cores.papel());
        if (!erros.isEmpty()) {
            throw new ErroApi(CodigoErro.VALIDACAO, erros);
        }
    }

    private static void exigir(Map<String, String> erros, String campo, String texto, String base) {
        if (entre(texto, base) < MINIMO) {
            erros.put(campo, ILEGIVEL);
        }
    }

    /** Entre texto, papel e abertura, a mais legível; no empate vale essa ordem. O site faz a mesma conta. */
    static String textoSobre(String cor, Cores cores) {
        String melhor = cores.texto();
        for (String outra : List.of(cores.papel(), cores.abertura())) {
            if (entre(outra, cor) > entre(melhor, cor)) {
                melhor = outra;
            }
        }
        return melhor;
    }

    static double entre(String uma, String outra) {
        double a = luminancia(uma);
        double b = luminancia(outra);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }

    private static double luminancia(String cor) {
        int rgb = Integer.parseInt(cor.substring(1), 16);
        return 0.2126 * linear(rgb >> 16 & 0xff) + 0.7152 * linear(rgb >> 8 & 0xff) + 0.0722 * linear(rgb & 0xff);
    }

    private static double linear(int canal) {
        double valor = canal / 255.0;
        return valor <= 0.04045 ? valor / 12.92 : Math.pow((valor + 0.055) / 1.055, 2.4);
    }
}
