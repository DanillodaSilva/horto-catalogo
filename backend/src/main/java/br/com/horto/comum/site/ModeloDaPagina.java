package br.com.horto.comum.site;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.stereotype.Component;

/** O index.html compilado, separado em antes e depois do trecho que muda por loja. */
@Component
class ModeloDaPagina {

    private static final String INICIO = "<!--app:inicio-->";
    private static final String FIM = "<!--app:fim-->";
    private static final String SEM_SITE = "<!doctype html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\">"
            + INICIO + FIM + "</head><body><p>Site ainda não compilado.</p></body></html>";

    private final String antes;
    private final String depois;

    ModeloDaPagina(ResourceLoader recursos, Environment ambiente) throws IOException {
        Resource arquivo = recursos.getResource("classpath:/site/index.html");
        String html = arquivo.exists() ? arquivo.getContentAsString(StandardCharsets.UTF_8) : "";
        if (!temMarcas(html)) {
            if (ambiente.acceptsProfiles(Profiles.of("prod"))) {
                throw new IllegalStateException("O index.html não existe ou está sem as marcas app:inicio e app:fim.");
            }
            html = SEM_SITE;
        }
        antes = html.substring(0, html.indexOf(INICIO));
        depois = html.substring(html.indexOf(FIM) + FIM.length());
    }

    private static boolean temMarcas(String html) {
        int inicio = html.indexOf(INICIO);
        return inicio >= 0 && html.indexOf(FIM) > inicio;
    }

    String com(String trecho) {
        return antes + trecho + depois;
    }
}
