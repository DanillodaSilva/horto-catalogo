package br.com.horto.seguranca;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import java.util.Collection;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AcessosServico implements Acessos {

    private final UsuarioRepositorio usuarios;
    private final Senhas senhas;
    private final SessoesAbertas sessoes;

    AcessosServico(UsuarioRepositorio usuarios, Senhas senhas, SessoesAbertas sessoes) {
        this.usuarios = usuarios;
        this.senhas = senhas;
        this.sessoes = sessoes;
    }

    @Override
    @Transactional
    public String criarParaLoja(long lojaId, String email) {
        String endereco = Emails.normalizar(email);
        if (usuarios.existsByEmail(endereco)) {
            throw emailEmUso();
        }
        String provisoria = senhas.gerarProvisoria();
        try {
            usuarios.saveAndFlush(Usuario.daLoja(lojaId, endereco, senhas.codificar(provisoria)));
        } catch (DataIntegrityViolationException e) {
            throw emailEmUso();
        }
        return provisoria;
    }

    /** Sem transação em volta: a senha nova já vale quando as sessões caem, então ninguém volta com a antiga. */
    @Override
    public String gerarNovaSenha(long lojaId) {
        Usuario usuario = daLoja(lojaId);
        String provisoria = senhas.gerarProvisoria();
        usuarios.trocarSenha(usuario.id(), senhas.codificar(provisoria), true);
        sessoes.encerrar(usuario.id());
        return provisoria;
    }

    @Override
    @Transactional
    public void alterarEmail(long lojaId, String email) {
        try {
            if (usuarios.alterarEmail(lojaId, Emails.normalizar(email)) == 0) {
                daLoja(lojaId);
            }
        } catch (DataIntegrityViolationException e) {
            throw emailEmUso();
        }
    }

    @Override
    public Map<Long, String> emails(Collection<Long> lojaIds) {
        return usuarios.findByLojaIdIn(lojaIds).stream()
                .collect(Collectors.toMap(Usuario::lojaId, Usuario::email));
    }

    @Override
    public void encerrarSessoes(long lojaId) {
        sessoes.encerrar(daLoja(lojaId).id());
    }

    private Usuario daLoja(long lojaId) {
        return usuarios.findByLojaId(lojaId).orElseThrow(() -> new ErroApi(CodigoErro.NAO_ENCONTRADO));
    }

    private static ErroApi emailEmUso() {
        return ErroApi.campo("email", "Outro horto já usa este e-mail.");
    }
}
