package br.com.horto.comum.erro;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Resposta de erro para filtros, onde o tratador dos controllers não alcança. */
@Component
public class EscritorDeErro {

    private final JsonMapper json;

    public EscritorDeErro(JsonMapper json) {
        this.json = json;
    }

    public void escrever(HttpServletResponse resposta, CodigoErro codigo) throws IOException {
        byte[] corpo = json.writeValueAsBytes(ErroResposta.de(codigo));
        resposta.setStatus(codigo.status());
        resposta.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        if (codigo.esperarSegundos() > 0) {
            resposta.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(codigo.esperarSegundos()));
        }
        resposta.setContentType(MediaType.APPLICATION_JSON_VALUE);
        resposta.setCharacterEncoding(StandardCharsets.UTF_8.name());
        resposta.setContentLength(corpo.length);
        resposta.getOutputStream().write(corpo);
    }
}
