package br.com.horto.seguranca;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.EscritorDeErro;
import br.com.horto.comum.sessao.Papel;
import br.com.horto.comum.sessao.UsuarioSessao;
import br.com.horto.comum.web.Caminho;
import br.com.horto.endereco.ContextoAtual;
import br.com.horto.endereco.ContextoEndereco;
import br.com.horto.endereco.Lojas;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Confere a cada chamada se a sessão ainda pode ser usada neste endereço. Não é um bean para o servidor
 * não registrar o filtro também fora da cadeia de segurança.
 */
class FiltroSessaoLoja extends OncePerRequestFilter {

    private final Lojas lojas;
    private final EscritorDeErro escritor;

    FiltroSessaoLoja(Lojas lojas, EscritorDeErro escritor) {
        this.lojas = lojas;
        this.escritor = escritor;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest requisicao, HttpServletResponse resposta, FilterChain cadeia)
            throws ServletException, IOException {
        CodigoErro recusa = motivoDaRecusa(requisicao);
        if (recusa == null) {
            cadeia.doFilter(requisicao, resposta);
            return;
        }
        if (recusa == CodigoErro.LOJA_SUSPENSA) {
            HttpSession sessao = requisicao.getSession(false);
            if (sessao != null) {
                sessao.invalidate();
            }
            SecurityContextHolder.clearContext();
        }
        escritor.escrever(resposta, recusa);
    }

    private CodigoErro motivoDaRecusa(HttpServletRequest requisicao) {
        String caminho = Caminho.de(requisicao);
        Authentication conectado = SecurityContextHolder.getContext().getAuthentication();
        if (conectado == null || !(conectado.getPrincipal() instanceof UsuarioSessao usuario)
                || ConfiguracaoSeguranca.SEM_LOGIN.contains(caminho)) {
            return null;
        }
        boolean noAdmin = ContextoAtual.de(requisicao) instanceof ContextoEndereco.Admin;
        if (noAdmin != (usuario.papel() == Papel.ADMIN)) {
            return CodigoErro.NAO_AUTENTICADO;
        }
        if (usuario.lojaId() != null && lojas.exigir(usuario.lojaId()).pausada()) {
            return CodigoErro.LOJA_SUSPENSA;
        }
        return usuario.trocarSenha() && !Caminho.dentroDe(caminho, "/api/acesso")
                ? CodigoErro.TROCAR_SENHA : null;
    }
}
