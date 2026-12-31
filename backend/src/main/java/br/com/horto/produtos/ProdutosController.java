package br.com.horto.produtos;

import br.com.horto.comum.sessao.UsuarioSessao;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/painel/produtos")
class ProdutosController {

    private final ProdutosServico produtos;

    ProdutosController(ProdutosServico produtos) {
        this.produtos = produtos;
    }

    @GetMapping
    ProdutosPainel todos(@AuthenticationPrincipal UsuarioSessao usuario) {
        return produtos.todos(usuario.lojaId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    ProdutoPainel criar(@AuthenticationPrincipal UsuarioSessao usuario, @Valid @RequestBody ProdutoEntrada entrada) {
        return produtos.criar(usuario.lojaId(), entrada);
    }

    @PutMapping("/{id}")
    ProdutoPainel alterar(@AuthenticationPrincipal UsuarioSessao usuario, @PathVariable long id,
            @Valid @RequestBody ProdutoEntrada entrada) {
        return produtos.alterar(usuario.lojaId(), id, entrada);
    }

    @PutMapping("/{id}/venda")
    ProdutoPainel mudarVenda(@AuthenticationPrincipal UsuarioSessao usuario, @PathVariable long id,
            @Valid @RequestBody VendaEntrada entrada) {
        return produtos.mudarVenda(usuario.lojaId(), id, entrada.aVenda());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void excluir(@AuthenticationPrincipal UsuarioSessao usuario, @PathVariable long id) {
        produtos.excluir(usuario.lojaId(), id);
    }
}
