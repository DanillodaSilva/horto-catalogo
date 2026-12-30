package br.com.horto.seguranca;

import br.com.horto.comum.sessao.UsuarioSessao;
import br.com.horto.comum.tempo.Relogio;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.stereotype.Component;

/** O login acontece em um controller, então a troca da sessão e do CSRF é feita aqui, à mão. */
@Component
class SessaoHttp {

    /** Hora em que a senha foi digitada, em milissegundos: número simples, porque fica gravado na sessão. */
    static final String ENTROU_EM = "entrouEm";

    private final SecurityContextRepository contextos;
    private final CsrfTokenRepository csrf;
    private final Relogio relogio;

    SessaoHttp(SecurityContextRepository contextos, CsrfTokenRepository csrf, Relogio relogio) {
        this.contextos = contextos;
        this.csrf = csrf;
        this.relogio = relogio;
    }

    /** Sempre em uma sessão nova: um id conhecido antes do login não serve para nada depois. */
    void iniciar(UsuarioSessao usuario, HttpServletRequest requisicao, HttpServletResponse resposta) {
        encerrar(requisicao, resposta);
        SecurityContext contexto = SecurityContextHolder.createEmptyContext();
        contexto.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(usuario, null,
                List.of(new SimpleGrantedAuthority("ROLE_" + usuario.papel()))));
        SecurityContextHolder.setContext(contexto);
        contextos.saveContext(contexto, requisicao, resposta);
        requisicao.getSession().setAttribute(ENTROU_EM, relogio.agora().toEpochMilli());
    }

    void encerrar(HttpServletRequest requisicao, HttpServletResponse resposta) {
        HttpSession sessao = requisicao.getSession(false);
        if (sessao != null) {
            sessao.invalidate();
        }
        SecurityContextHolder.clearContext();
        csrf.saveToken(csrf.generateToken(requisicao), requisicao, resposta);
    }
}
