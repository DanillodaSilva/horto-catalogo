package br.com.horto.endereco;

import br.com.horto.comum.portas.ProdutosDaLoja;
import br.com.horto.comum.sessao.UsuarioSessao;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class LinkPainelController {

    private static final int FOTOS_DO_EXEMPLO = 3;

    private final Lojas lojas;
    private final Enderecos enderecos;
    private final ObjectProvider<ProdutosDaLoja> produtos;

    LinkPainelController(Lojas lojas, Enderecos enderecos, ObjectProvider<ProdutosDaLoja> produtos) {
        this.lojas = lojas;
        this.enderecos = enderecos;
        this.produtos = produtos;
    }

    @GetMapping("/api/painel/link")
    LinkPainel link(@AuthenticationPrincipal UsuarioSessao usuario) {
        LojaDados loja = lojas.exigir(usuario.lojaId());
        Visual visual = lojas.visual(loja.id()).semVersao();
        ProdutosDaLoja porta = produtos.getIfAvailable();
        List<String> fotos = porta == null ? List.of() : porta.primeirasFotos(loja.id(), FOTOS_DO_EXEMPLO);
        return new LinkPainel(enderecos.oficial(loja.id()), loja.nome(), loja.cidade(), visual.frase(), visual,
                fotos);
    }

    record LinkPainel(String endereco, String nome, String cidade, String frase, Visual visual,
            List<String> fotos) {}
}
