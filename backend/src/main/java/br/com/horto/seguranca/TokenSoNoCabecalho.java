package br.com.horto.seguranca;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;

/**
 * Aceita o token de CSRF só pelo cabeçalho. O padrão do Spring, sem o cabeçalho, procura no corpo, e
 * isso leria a foto inteira antes de conferir o login.
 */
class TokenSoNoCabecalho extends CsrfTokenRequestAttributeHandler {

    TokenSoNoCabecalho() {
        // Sem nome, o token é carregado na hora e o cookie sai em toda resposta, até na 401.
        setCsrfRequestAttributeName(null);
    }

    @Override
    public String resolveCsrfTokenValue(HttpServletRequest requisicao, CsrfToken token) {
        return requisicao.getHeader(token.getHeaderName());
    }
}
