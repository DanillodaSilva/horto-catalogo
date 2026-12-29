package br.com.horto.endereco;

import br.com.horto.comum.PropriedadesApp;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * O celular não resolve {@code *.localhost}, então o proxy do Vite informa o endereço escolhido neste
 * cabeçalho. A classe só existe no perfil {@code dev}: fora dele o cabeçalho não tem efeito.
 */
@Component
@Profile("dev")
class HostDeDesenvolvimento {

    private final PropriedadesApp app;

    HostDeDesenvolvimento(PropriedadesApp app) {
        this.app = app;
    }

    /** {@code null} quando a requisição não traz o cabeçalho. */
    String de(HttpServletRequest requisicao) {
        String alvo = requisicao.getHeader("X-Dev-Host");
        return alvo == null || alvo.isBlank() ? null : alvo.strip() + "." + app.dominioBase();
    }
}
