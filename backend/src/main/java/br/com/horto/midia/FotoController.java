package br.com.horto.midia;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.sessao.UsuarioSessao;
import br.com.horto.endereco.ContextoAtual;
import br.com.horto.endereco.ContextoEndereco;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
class FotoController {

    private final MidiasServico midias;

    FotoController(MidiasServico midias) {
        this.midias = midias;
    }

    @GetMapping("/midia/{id}/{tamanho}")
    ResponseEntity<Resource> foto(@PathVariable String id, @PathVariable String tamanho,
            @AuthenticationPrincipal UsuarioSessao usuario, HttpServletRequest requisicao) {
        // A loja sai do endereço no site e da sessão no painel. Só a administração vê a de qualquer horto.
        boolean site = ContextoAtual.de(requisicao) instanceof ContextoEndereco.Loja;
        Long lojaId = switch (ContextoAtual.de(requisicao)) {
            case ContextoEndereco.Loja loja -> Long.valueOf(loja.lojaId());
            case ContextoEndereco.Painel painel -> usuario.lojaId();
            case ContextoEndereco.Admin admin -> null;
            default -> throw new ErroApi(CodigoErro.NAO_ENCONTRADO);
        };
        return midias.buscar(lojaId, id, tamanho)
                .map(foto -> ResponseEntity.ok()
                        .contentType(foto.formato().tipo())
                        .cacheControl(site ? publico() : privado())
                        .<Resource>body(foto.arquivo()))
                .orElseThrow(() -> new ErroApi(CodigoErro.NAO_ENCONTRADO));
    }

    private static CacheControl publico() {
        return CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable();
    }

    private static CacheControl privado() {
        return CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable();
    }
}
