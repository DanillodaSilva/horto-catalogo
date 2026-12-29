package br.com.horto.seguranca;

import br.com.horto.comum.sessao.Papel;
import br.com.horto.comum.sessao.UsuarioSessao;
import br.com.horto.comum.web.IpCliente;
import br.com.horto.endereco.ContextoAtual;
import br.com.horto.endereco.ContextoEndereco;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/acesso")
class AcessoController {

    private final AcessoServico acesso;
    private final SessaoHttp sessao;
    private final SessoesAbertas abertas;

    AcessoController(AcessoServico acesso, SessaoHttp sessao, SessoesAbertas abertas) {
        this.acesso = acesso;
        this.sessao = sessao;
        this.abertas = abertas;
    }

    @GetMapping("/eu")
    Eu eu(@AuthenticationPrincipal UsuarioSessao usuario) {
        return acesso.eu(usuario);
    }

    @PostMapping("/entrar")
    Eu entrar(@Valid @RequestBody Entrada entrada, HttpServletRequest requisicao, HttpServletResponse resposta) {
        UsuarioSessao usuario = acesso.entrar(entrada, papelDo(requisicao), IpCliente.de(requisicao));
        Eu eu = acesso.eu(usuario);
        sessao.iniciar(usuario, requisicao, resposta);
        return eu;
    }

    @PostMapping("/sair")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void sair(HttpServletRequest requisicao, HttpServletResponse resposta) {
        sessao.encerrar(requisicao, resposta);
    }

    @PutMapping("/senha")
    Eu trocarSenha(@AuthenticationPrincipal UsuarioSessao conectado, @Valid @RequestBody TrocaDeSenha troca,
            HttpServletRequest requisicao, HttpServletResponse resposta) {
        UsuarioSessao usuario = acesso.trocarSenha(conectado, troca);
        abertas.encerrar(usuario.usuarioId());
        sessao.iniciar(usuario, requisicao, resposta);
        return acesso.eu(usuario);
    }

    private static Papel papelDo(HttpServletRequest requisicao) {
        return ContextoAtual.de(requisicao) instanceof ContextoEndereco.Admin ? Papel.ADMIN : Papel.LOJA;
    }
}
