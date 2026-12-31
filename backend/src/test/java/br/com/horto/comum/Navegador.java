package br.com.horto.comum;

import jakarta.servlet.http.Cookie;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.json.JsonMapper;

/** Faz o papel do navegador nos testes: um endereço, os cookies dele e o cabeçalho de CSRF. */
public class Navegador {

    private final MockMvc mvc;
    private final JsonMapper json;
    private final String host;
    private final Map<String, Cookie> cookies = new LinkedHashMap<>();
    private String ip = "10." + sorteio() + "." + sorteio() + "." + sorteio();

    Navegador(MockMvc mvc, JsonMapper json, String host) {
        this.mvc = mvc;
        this.json = json;
        this.host = host;
    }

    private static int sorteio() {
        return ThreadLocalRandom.current().nextInt(256);
    }

    public Navegador comIp(String novo) {
        ip = novo;
        return this;
    }

    /** Outro endereço com os mesmos cookies, como faria quem os copiasse. */
    public Navegador copiarPara(String outroHost) {
        Navegador outro = new Navegador(mvc, json, outroHost);
        outro.cookies.putAll(cookies);
        return outro;
    }

    public Navegador sem(String cookie) {
        cookies.remove(cookie);
        return this;
    }

    public String cookie(String nome) {
        return cookies.containsKey(nome) ? cookies.get(nome).getValue() : null;
    }

    public ResultActions get(String caminho) throws Exception {
        return pedir(HttpMethod.GET, caminho, null);
    }

    public ResultActions post(String caminho, Object corpo) throws Exception {
        return pedir(HttpMethod.POST, caminho, corpo);
    }

    public ResultActions put(String caminho, Object corpo) throws Exception {
        return pedir(HttpMethod.PUT, caminho, corpo);
    }

    public ResultActions delete(String caminho) throws Exception {
        return pedir(HttpMethod.DELETE, caminho, null);
    }

    public ResultActions pedir(HttpMethod metodo, String caminho, Object corpo) throws Exception {
        var pedido = MockMvcRequestBuilders.request(metodo, URI.create(caminho));
        if (corpo != null) {
            pedido.contentType(MediaType.APPLICATION_JSON)
                    .content(corpo instanceof String texto ? texto : json.writeValueAsString(corpo));
        }
        return executar(pedido);
    }

    public ResultActions enviarFoto(String caminho, byte[] arquivo) throws Exception {
        return executar(MockMvcRequestBuilders.multipart(URI.create(caminho))
                .file(new MockMultipartFile("arquivo", "foto.jpg", "image/jpeg", arquivo)));
    }

    private ResultActions executar(AbstractMockHttpServletRequestBuilder<?> pedido) throws Exception {
        pedido.header("Host", host).with(requisicao -> {
            requisicao.setRemoteAddr(ip);
            return requisicao;
        });
        if (!cookies.isEmpty()) {
            pedido.cookie(cookies.values().toArray(Cookie[]::new));
        }
        if (cookies.containsKey("XSRF-TOKEN")) {
            pedido.header("X-XSRF-TOKEN", cookie("XSRF-TOKEN"));
        }
        ResultActions resposta = mvc.perform(pedido);
        for (Cookie cookie : resposta.andReturn().getResponse().getCookies()) {
            if (cookie.getMaxAge() == 0) {
                cookies.remove(cookie.getName());
            } else {
                cookies.put(cookie.getName(), cookie);
            }
        }
        return resposta;
    }
}
