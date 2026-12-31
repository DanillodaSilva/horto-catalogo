package br.com.horto.seguranca;

import br.com.horto.comum.tempo.Relogio;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Encerra a sessão 7 dias depois da entrada, mesmo em uso: o painel aberto consulta sozinho e ela nunca venceria
 * por falta de uso. A chamada segue como a de quem não entrou. Vem antes de qualquer filtro que leia quem está
 * conectado. Não é um bean para o servidor não registrar o filtro também fora da cadeia de segurança.
 */
class FiltroLimiteDaSessao extends OncePerRequestFilter {

    static final Duration LIMITE = Duration.ofDays(7);

    private final Relogio relogio;

    FiltroLimiteDaSessao(Relogio relogio) {
        this.relogio = relogio;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest requisicao, HttpServletResponse resposta, FilterChain cadeia)
            throws ServletException, IOException {
        HttpSession sessao = requisicao.getSession(false);
        if (sessao != null && !relogio.agora().isBefore(entrada(sessao).plus(LIMITE))) {
            // Cada chamada tem a sua cópia da sessão: duas vencendo juntas só apagam a mesma linha duas vezes.
            sessao.invalidate();
            SecurityContextHolder.clearContext();
        }
        cadeia.doFilter(requisicao, resposta);
    }

    /** Sessão aberta antes de existir esse limite não tem a hora da entrada: vale a da criação. */
    private static Instant entrada(HttpSession sessao) {
        return Instant.ofEpochMilli(sessao.getAttribute(SessaoHttp.ENTROU_EM) instanceof Long entrouEm
                ? entrouEm : sessao.getCreationTime());
    }
}
