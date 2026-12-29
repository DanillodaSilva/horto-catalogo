package br.com.horto.admin;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.endereco.Cores;
import java.util.LinkedHashMap;
import java.util.Map;

/** Contraste entre duas cores pela fórmula da WCAG, sem arredondar. */
final class Contraste {

    private static final double MINIMO = 3;

    private Contraste() {}

    /** Recusa combinações em que texto, botão ou preço quase não aparecem. */
    static void exigir(Cores cores) {
        Map<String, String> erros = new LinkedHashMap<>();
        if (entre(cores.texto(), cores.fundo()) < MINIMO) {
            erros.put("cores.texto", mensagem("textos", "Textos"));
        }
        // O texto do botão usa a cor mais legível entre estas duas.
        if (Math.max(entre(cores.texto(), cores.botao()), entre(cores.papel(), cores.botao())) < MINIMO) {
            erros.put("cores.botao", mensagem("botões", "Botões"));
        }
        if (entre(cores.preco(), cores.papel()) < MINIMO) {
            erros.put("cores.preco", mensagem("preços", "Preços"));
        }
        if (!erros.isEmpty()) {
            throw new ErroApi(CodigoErro.VALIDACAO, erros);
        }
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

    private static String mensagem(String par, String cor) {
        return "Não dá para salvar assim: " + par + " quase não aparecem. Escureça " + cor + ".";
    }
}
