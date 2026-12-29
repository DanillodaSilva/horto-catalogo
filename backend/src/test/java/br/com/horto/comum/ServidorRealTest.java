package br.com.horto.comum;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.env.Environment;
import org.springframework.web.filter.FormContentFilter;

/** O que só aparece no servidor de verdade: cookies, portas, limites de leitura e caminhos disfarçados. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
class ServidorRealTest extends BaseApi {

    @LocalServerPort
    private int porta;

    @LocalManagementPort
    private int portaInterna;

    @Autowired
    private Environment ambiente;

    @Autowired
    private ObjectProvider<FormContentFilter> filtrosDeFormulario;

    @Test
    void loginRealUsaOCookieCerto() throws Exception {
        String antes = pedir(porta, "GET /api/acesso/eu", "admin.localhost", "", "");
        assertThat(antes).startsWith("HTTP/1.1 401");
        String csrf = achar(antes, "XSRF-TOKEN=([^;]+)");
        assertThat(antes).doesNotContain("SESSAO=");

        String dados = json.writeValueAsString(Map.of("email", ADMIN_EMAIL, "senha", ADMIN_SENHA));
        String entrou = pedir(porta, "POST /api/acesso/entrar", "admin.localhost",
                "Cookie: XSRF-TOKEN=" + csrf + "\r\nX-XSRF-TOKEN: " + csrf + "\r\nContent-Type: application/json\r\n",
                dados);
        assertThat(entrou).startsWith("HTTP/1.1 200");
        String cookie = achar(entrou, "Set-Cookie: (SESSAO=[^\r]+)");
        assertThat(cookie).contains("Path=/", "HttpOnly", "SameSite=Lax").doesNotContain("Domain");
        assertThat(achar(entrou, "Set-Cookie: (XSRF-TOKEN=[^\r]+)")).doesNotContain("HttpOnly", "Domain", csrf);

        String sessao = achar(cookie, "(SESSAO=[^;]+)");
        assertThat(pedir(porta, "GET /api/admin/hortos", "admin.localhost", "Cookie: " + sessao + "\r\n", ""))
                .startsWith("HTTP/1.1 200").contains("Cache-Control: no-store");
        // A mesma sessão não abre o painel nem é lida no site.
        assertThat(pedir(porta, "GET /api/painel/link", "painel.localhost", "Cookie: " + sessao + "\r\n", ""))
                .startsWith("HTTP/1.1 401");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/./admin/hortos", "//api/admin/hortos", "/api//admin/hortos",
            "/x/../api/admin/hortos", "/%61pi/admin/hortos", "/api/admin;x=1/hortos", "/api/admin%2fhortos",
            "/API/admin/hortos", "/api/publico/../admin/hortos", "/api/publico/..;/admin/hortos",
            "/api/admin/hortos/", "/api/%2e/admin/hortos", "/api\\admin\\hortos"})
    void caminhoDisfarcadoNaoChegaNaAdministracao(String caminho) throws Exception {
        Horto horto = criarHorto(admin());
        for (String host : new String[] {horto.host(), "painel.localhost", "localhost", "admin.localhost"}) {
            String resposta = pedir(porta, "GET " + caminho, host, "", "");
            assertThat(resposta.substring(9, 12)).isIn("400", "401", "404", "200");
            assertThat(resposta).doesNotContain("\"hortos\"", "pedidosRecebidos", "exception", "org.springframework");
        }
    }

    @Test
    void siteDaLojaNuncaCriaCookie() throws Exception {
        Horto horto = criarHorto(admin());
        for (String caminho : new String[] {"/", "/p/1", "/robots.txt", "/sitemap.xml", "/midia/x/grande",
                "/api/publico/loja", "/api/versao"}) {
            assertThat(pedir(porta, "GET " + caminho, horto.host(), "", "")).doesNotContainIgnoringCase("set-cookie");
        }
    }

    @Test
    void corpoSemTamanhoDeclaradoTambemTemLimite() throws Exception {
        String csrf = achar(pedir(porta, "GET /api/acesso/eu", "admin.localhost", "", ""), "XSRF-TOKEN=([^;]+)");
        String cabecalhos = "Cookie: XSRF-TOKEN=" + csrf + "\r\nX-XSRF-TOKEN: " + csrf + "\r\n";
        String corpo = "{\"email\":\"" + "a".repeat(40_000) + "\",\"senha\":\"x\"}";
        String emPedacos = Integer.toHexString(corpo.length()) + "\r\n" + corpo + "\r\n0\r\n\r\n";
        assertThat(pedirCru(porta, "POST /api/acesso/entrar HTTP/1.1\r\nHost: admin.localhost\r\n"
                + "Connection: close\r\nContent-Type: application/json\r\nTransfer-Encoding: chunked\r\n"
                + cabecalhos + "\r\n" + emPedacos)).startsWith("HTTP/1.1 413").contains("CORPO_GRANDE");
        assertThat(pedir(porta, "POST /api/acesso/entrar", "admin.localhost", cabecalhos
                + "Content-Type: application/x-www-form-urlencoded\r\n", "email=a&senha=b"))
                .startsWith("HTTP/1.1 400").contains("REQUISICAO_INVALIDA");
    }

    @Test
    void fotoAcimaDoLimiteDoServidorTemMensagemPropria() throws Exception {
        Horto horto = criarHorto(admin());
        String csrf = achar(pedir(porta, "GET /api/acesso/eu", "painel.localhost", "", ""), "XSRF-TOKEN=([^;]+)");
        String login = json.writeValueAsString(Map.of("email", horto.email(), "senha", horto.senha()));
        String tipoJson = "Content-Type: application/json\r\n";
        String entrou = pedir(porta, "POST /api/acesso/entrar", "painel.localhost", com(csrf, "") + tipoJson, login);
        csrf = achar(entrou, "XSRF-TOKEN=([^;]+)");
        String troca = json.writeValueAsString(
                Map.of("senhaAtual", horto.senha(), "senhaNova", senhaNova(horto)));
        String trocou = pedir(porta, "PUT /api/acesso/senha", "painel.localhost",
                com(csrf, achar(entrou, "(SESSAO=[^;]+)")) + tipoJson, troca);
        assertThat(trocou).startsWith("HTTP/1.1 200");
        csrf = achar(trocou, "XSRF-TOKEN=([^;]+)");

        String corpo = "--x\r\nContent-Disposition: form-data; name=\"arquivo\"; filename=\"a.jpg\"\r\n\r\n"
                + "a".repeat(5 * 1024 * 1024 + 1) + "\r\n--x--\r\n";
        assertThat(pedir(porta, "POST /api/painel/midia", "painel.localhost",
                com(csrf, achar(trocou, "(SESSAO=[^;]+)")) + "Content-Type: multipart/form-data; boundary=x\r\n",
                corpo)).startsWith("HTTP/1.1 413").contains("FOTO_GRANDE");
    }

    @Test
    void rotaDeFotoSoAceitaCorpoGrandeNoEnvioDeFoto() throws Exception {
        String formulario = "Content-Type: application/x-www-form-urlencoded\r\n";
        String grande = "a=" + "b".repeat(100_000);
        for (String rota : new String[] {"painel.localhost /api/painel/midia",
                "admin.localhost /api/admin/hortos/1/midia"}) {
            String host = rota.split(" ")[0];
            String caminho = rota.split(" ")[1];
            for (String metodo : new String[] {"PUT ", "PATCH ", "DELETE ", "POST "}) {
                assertThat(pedir(porta, metodo + caminho, host, formulario, grande))
                        .as(metodo + caminho).startsWith("HTTP/1.1 413").contains("CORPO_GRANDE");
                assertThat(pedir(porta, metodo + caminho, host, formulario, "a=b"))
                        .as(metodo + caminho).startsWith("HTTP/1.1 400").contains("REQUISICAO_INVALIDA");
            }
            assertThat(pedir(porta, "PUT " + caminho, host,
                    "Content-Type: multipart/form-data; boundary=x\r\n", grande)).startsWith("HTTP/1.1 413");
            assertThat(pedir(porta, "POST " + caminho, host, "Content-Type: application/json\r\n", grande))
                    .startsWith("HTTP/1.1 413");
        }
        assertThat(filtrosDeFormulario.getIfAvailable()).isNull();
    }

    /** Procurar o token no corpo obrigaria o servidor a ler a foto inteira de quem nem entrou. */
    @Test
    void tokenDeCsrfNoCorpoNaoVale() throws Exception {
        String csrf = achar(pedir(porta, "GET /api/acesso/eu", "painel.localhost", "", ""), "XSRF-TOKEN=([^;]+)");
        byte[] mascarado = new byte[csrf.length() * 2];
        System.arraycopy(csrf.getBytes(StandardCharsets.UTF_8), 0, mascarado, csrf.length(), csrf.length());
        String noCorpo = Base64.getUrlEncoder().encodeToString(mascarado);
        String tipo = "Cookie: XSRF-TOKEN=" + csrf + "\r\nContent-Type: multipart/form-data; boundary=x\r\n";
        String corpo = "--x\r\nContent-Disposition: form-data; name=\"_csrf\"\r\n\r\n" + noCorpo + "\r\n--x--\r\n";
        assertThat(pedir(porta, "POST /api/painel/midia", "painel.localhost", tipo, corpo))
                .startsWith("HTTP/1.1 403").contains("CSRF_INVALIDO");
        assertThat(pedir(porta, "POST /api/painel/midia?_csrf=" + noCorpo, "painel.localhost", tipo, corpo))
                .startsWith("HTTP/1.1 403").contains("CSRF_INVALIDO");
        assertThat(pedir(porta, "POST /api/painel/midia", "painel.localhost",
                tipo + "X-XSRF-TOKEN: " + csrf + "\r\n", corpo)).startsWith("HTTP/1.1 401");
    }

    @Test
    void portaInternaRespondeAoProxyEAPublicaNao() throws Exception {
        Horto horto = criarHorto(admin());
        String rota = "GET /interno/endereco-permitido?domain=";
        assertThat(pedir(portaInterna, rota + horto.host(), "localhost", "", "")).startsWith("HTTP/1.1 200");
        assertThat(pedir(portaInterna, rota + "outro.exemplo.com", "localhost", "", "")).startsWith("HTTP/1.1 404");
        assertThat(pedir(portaInterna, "GET /interno/endereco-permitido", "localhost", "", ""))
                .startsWith("HTTP/1.1 404");
        assertThat(pedir(portaInterna, "GET /interno/health", "localhost", "", ""))
                .startsWith("HTTP/1.1 200").contains("UP").doesNotContain("MySQL");
        assertThat(pedir(portaInterna, "GET /interno/env", "localhost", "", "")).startsWith("HTTP/1.1 404");
        assertThat(pedir(porta, "GET /interno/health", "admin.localhost", "", "")).doesNotContain("\"UP\"");
        assertThat(ambiente.getProperty("management.endpoints.web.base-path")).isEqualTo("/interno");
    }

    private static String com(String csrf, String sessao) {
        return "Cookie: XSRF-TOKEN=" + csrf + (sessao.isEmpty() ? "" : "; " + sessao) + "\r\nX-XSRF-TOKEN: " + csrf
                + "\r\n";
    }

    private static String achar(String texto, String expressao) {
        Matcher achado = Pattern.compile(expressao).matcher(texto);
        assertThat(achado.find()).as(expressao).isTrue();
        return achado.group(1);
    }

    private static String pedir(int porta, String linha, String host, String cabecalhos, String corpo)
            throws IOException {
        return pedirCru(porta, linha + " HTTP/1.1\r\nHost: " + host + "\r\nConnection: close\r\n" + cabecalhos
                + "Content-Length: " + corpo.length() + "\r\n\r\n" + corpo);
    }

    /** Direto no soquete: um cliente HTTP comum arrumaria o caminho e não deixaria trocar o Host. */
    private static String pedirCru(int porta, String pedido) throws IOException {
        try (Socket soquete = new Socket("127.0.0.1", porta)) {
            soquete.setSoTimeout(20_000);
            soquete.getOutputStream().write(pedido.getBytes(StandardCharsets.UTF_8));
            soquete.getOutputStream().flush();
            ByteArrayOutputStream resposta = new ByteArrayOutputStream();
            soquete.getInputStream().transferTo(resposta);
            return resposta.toString(StandardCharsets.UTF_8);
        }
    }
}
