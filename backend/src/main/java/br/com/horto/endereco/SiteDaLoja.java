package br.com.horto.endereco;

import br.com.horto.comum.PropriedadesApp;
import br.com.horto.comum.portas.ProdutosDaLoja;
import br.com.horto.comum.site.DadosDoSite;
import br.com.horto.comum.site.MetaSite;
import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

@Component
class SiteDaLoja implements DadosDoSite {

    private static final int MAXIMO_NO_SITEMAP = 300;
    private static final String COR_PADRAO = "#faf5e6";
    private static final String BOTAO_PADRAO = "#c3d8ae";

    private final Lojas lojas;
    private final Enderecos enderecos;
    private final PropriedadesApp app;
    private final ObjectProvider<ProdutosDaLoja> produtos;

    SiteDaLoja(Lojas lojas, Enderecos enderecos, PropriedadesApp app, ObjectProvider<ProdutosDaLoja> produtos) {
        this.lojas = lojas;
        this.enderecos = enderecos;
        this.app = app;
        this.produtos = produtos;
    }

    @Override
    public MetaSite da(HttpServletRequest requisicao) {
        return switch (ContextoAtual.de(requisicao)) {
            case ContextoEndereco.Loja loja when loja.pausada() ->
                    semLoja("PAUSADA", 503, "Loja indisponível", true);
            case ContextoEndereco.Loja loja -> daLoja(loja.lojaId());
            case ContextoEndereco.Painel painel -> semLoja("PAINEL", 200, "Painel do horto", true);
            case ContextoEndereco.Admin admin -> semLoja("ADMIN", 200, "Administração geral", true);
            case ContextoEndereco.Neutro neutro -> semLoja("NEUTRO", 200, app.nome(), false);
            case ContextoEndereco.Desconhecido desconhecido ->
                    semLoja("DESCONHECIDO", 404, "Página não encontrada", true);
        };
    }

    @Override
    public List<String> paginas(HttpServletRequest requisicao) {
        long lojaId = ContextoAtual.exigirLoja(requisicao).lojaId();
        String oficial = enderecos.oficial(lojaId);
        List<String> paginas = new ArrayList<>(List.of(oficial + "/", oficial + "/privacidade"));
        produtos.ifAvailable(porta -> porta.catalogo(lojaId, MAXIMO_NO_SITEMAP)
                .forEach(produto -> paginas.add(oficial + "/p/" + produto.id())));
        return paginas;
    }

    private MetaSite daLoja(long lojaId) {
        LojaDados loja = lojas.exigir(lojaId);
        VisualDados visual = lojas.visual(lojaId);
        String oficial = enderecos.oficial(lojaId);
        return new MetaSite("LOJA", 200, loja.nome(),
                visual.apoio() != null ? visual.apoio() : visual.frase(),
                oficial,
                visual.capaId() == null ? null : oficial + "/midia/" + visual.capaId() + "/grande",
                visual.cores().fundo(),
                visual.logoId() == null ? icone(visual.cores().botao()) : "/midia/" + visual.logoId() + "/logo",
                false);
    }

    private static MetaSite semLoja(String contexto, int status, String titulo, boolean noindex) {
        return new MetaSite(contexto, status, titulo, null, null, null, COR_PADRAO, icone(BOTAO_PADRAO), noindex);
    }

    private static String icone(String cor) {
        return "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E"
                + "%3Ccircle cx='16' cy='16' r='15' fill='" + cor.replace("#", "%23") + "'/%3E%3C/svg%3E";
    }
}
