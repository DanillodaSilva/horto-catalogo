package br.com.horto.comum.site;

import static org.springframework.web.util.HtmlUtils.htmlEscape;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.web.Caminho;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.util.stream.Collectors;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** Entrega o site com os dados da loja certa já no HTML, para o link aparecer bonito ao ser enviado. */
@Controller
class PaginaController {

    private static final MediaType HTML = new MediaType(MediaType.TEXT_HTML, StandardCharsets.UTF_8);
    private static final MediaType TEXTO = new MediaType(MediaType.TEXT_PLAIN, StandardCharsets.UTF_8);
    private static final MediaType XML = new MediaType(MediaType.APPLICATION_XML, StandardCharsets.UTF_8);

    private final DadosDoSite dados;
    private final ModeloDaPagina modelo;

    PaginaController(DadosDoSite dados, ModeloDaPagina modelo) {
        this.dados = dados;
        this.modelo = modelo;
    }

    @GetMapping({"/", "/{primeiro:(?!api$|midia$|assets$).+}/{*resto}"})
    ResponseEntity<String> pagina(HttpServletRequest requisicao) {
        String caminho = Caminho.de(requisicao);
        if (caminho.substring(caminho.lastIndexOf('/') + 1).contains(".")) {
            throw new ErroApi(CodigoErro.NAO_ENCONTRADO);
        }
        MetaSite meta = dados.da(requisicao);
        boolean pausada = meta.status() == 503;
        ResponseEntity.BodyBuilder resposta = ResponseEntity.status(meta.status())
                .contentType(HTML)
                .header(HttpHeaders.CACHE_CONTROL, pausada ? "no-store" : "no-cache");
        if (pausada) {
            resposta.header(HttpHeaders.RETRY_AFTER,
                    String.valueOf(CodigoErro.LOJA_INDISPONIVEL.esperarSegundos()));
        }
        if (meta.noindex()) {
            resposta.header("X-Robots-Tag", "noindex");
        }
        return resposta.body(modelo.com(cabecalho(meta, requisicao.getRequestURI())));
    }

    @GetMapping("/robots.txt")
    ResponseEntity<String> robots(HttpServletRequest requisicao) {
        MetaSite meta = dados.da(requisicao);
        if (meta.status() == 404) {
            throw new ErroApi(CodigoErro.NAO_ENCONTRADO);
        }
        // Fora da loja nada é bloqueado aqui, senão o buscador não chegaria a ler o noindex.
        String texto = ehLoja(meta)
                ? "User-agent: *\nDisallow: /lista\nDisallow: /pronto\n\nSitemap: " + meta.url() + "/sitemap.xml\n"
                : "User-agent: *\nDisallow:\n";
        return ResponseEntity.ok().contentType(TEXTO).header(HttpHeaders.CACHE_CONTROL, "no-cache").body(texto);
    }

    @GetMapping("/sitemap.xml")
    ResponseEntity<String> sitemap(HttpServletRequest requisicao) {
        MetaSite meta = dados.da(requisicao);
        if (!ehLoja(meta)) {
            throw new ErroApi(meta.status() == 503 ? CodigoErro.LOJA_INDISPONIVEL : CodigoErro.NAO_ENCONTRADO);
        }
        String enderecos = dados.paginas(requisicao).stream()
                .map(url -> "<url><loc>" + htmlEscape(url) + "</loc></url>")
                .collect(Collectors.joining("\n"));
        return ResponseEntity.ok().contentType(XML).header(HttpHeaders.CACHE_CONTROL, "no-cache")
                .body("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
                        + "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n" + enderecos + "\n</urlset>\n");
    }

    private static boolean ehLoja(MetaSite meta) {
        return meta.contexto().equals("LOJA");
    }

    private static String cabecalho(MetaSite meta, String caminho) {
        StringBuilder html = new StringBuilder("<title>").append(htmlEscape(meta.titulo())).append("</title>");
        porNome(html, "app:contexto", meta.contexto());
        porNome(html, "description", meta.descricao());
        porNome(html, "theme-color", meta.corTema());
        if (meta.noindex()) {
            porNome(html, "robots", "noindex");
        }
        if (meta.icone() != null) {
            html.append("\n<link rel=\"icon\" href=\"").append(htmlEscape(meta.icone())).append("\">");
        }
        if (ehLoja(meta)) {
            String endereco = meta.url() + caminho;
            html.append("\n<link rel=\"canonical\" href=\"").append(htmlEscape(endereco)).append("\">");
            porPropriedade(html, "og:title", meta.titulo());
            porPropriedade(html, "og:description", meta.descricao());
            porPropriedade(html, "og:url", endereco);
            porPropriedade(html, "og:type", "website");
            porPropriedade(html, "og:locale", "pt_BR");
            porPropriedade(html, "og:image", meta.imagemUrl());
            html.append("\n<link rel=\"preload\" as=\"fetch\" href=\"/api/publico/loja\" crossorigin=\"anonymous\">");
        }
        return html.toString();
    }

    private static void porNome(StringBuilder html, String nome, String valor) {
        meta(html, "name", nome, valor);
    }

    private static void porPropriedade(StringBuilder html, String nome, String valor) {
        meta(html, "property", nome, valor);
    }

    private static void meta(StringBuilder html, String atributo, String nome, String valor) {
        if (valor != null) {
            html.append("\n<meta ").append(atributo).append("=\"").append(nome).append("\" content=\"")
                    .append(htmlEscape(valor)).append("\">");
        }
    }
}
