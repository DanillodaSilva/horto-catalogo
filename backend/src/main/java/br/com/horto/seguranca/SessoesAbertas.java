package br.com.horto.seguranca;

import br.com.horto.comum.sessao.UsuarioSessao;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.stereotype.Component;

@Component
class SessoesAbertas {

    private final FindByIndexNameSessionRepository<?> sessoes;

    SessoesAbertas(FindByIndexNameSessionRepository<?> sessoes) {
        this.sessoes = sessoes;
    }

    void encerrar(long usuarioId) {
        sessoes.findByPrincipalName(UsuarioSessao.nomeDe(usuarioId)).keySet().forEach(sessoes::deleteById);
    }
}
