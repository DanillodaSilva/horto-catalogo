package br.com.horto.seguranca;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.limite.LimiteUso;
import br.com.horto.comum.sessao.Papel;
import br.com.horto.comum.sessao.UsuarioSessao;
import br.com.horto.endereco.Lojas;
import java.time.Duration;
import org.springframework.stereotype.Service;

@Service
class AcessoServico {

    private static final int MAXIMO_POR_IP = 30;
    private static final Duration JANELA_POR_IP = Duration.ofMinutes(15);

    private final UsuarioRepositorio usuarios;
    private final Senhas senhas;
    private final Tentativas tentativas;
    private final LimiteUso limite;
    private final Lojas lojas;

    AcessoServico(UsuarioRepositorio usuarios, Senhas senhas, Tentativas tentativas, LimiteUso limite,
            Lojas lojas) {
        this.usuarios = usuarios;
        this.senhas = senhas;
        this.tentativas = tentativas;
        this.limite = limite;
        this.lojas = lojas;
    }

    UsuarioSessao entrar(Entrada entrada, Papel papelDoEndereco, String ip) {
        limite.exigir("login", ip, MAXIMO_POR_IP, JANELA_POR_IP, CodigoErro.LOGIN_BLOQUEADO);
        String email = Emails.normalizar(entrada.email());
        Usuario usuario = Emails.podeTerConta(email) ? usuarios.findByEmail(email).orElse(null) : null;
        if (usuario == null) {
            tentativas.exigirLivreSemConta(email);
            senhas.compararComNada();
            tentativas.somarErroSemConta(email);
            throw new ErroApi(CodigoErro.CREDENCIAIS_INVALIDAS);
        }
        tentativas.exigirLivre(usuario);
        if (!senhas.confere(entrada.senha(), usuario.senhaHash()) || usuario.papel() != papelDoEndereco) {
            tentativas.somarErro(usuario);
            throw new ErroApi(CodigoErro.CREDENCIAIS_INVALIDAS);
        }
        tentativas.zerar(usuario);
        if (usuario.lojaId() != null && lojas.exigir(usuario.lojaId()).pausada()) {
            throw new ErroApi(CodigoErro.LOJA_SUSPENSA);
        }
        return usuario.sessao();
    }

    UsuarioSessao trocarSenha(UsuarioSessao conectado, TrocaDeSenha troca) {
        conferirNova(troca.senhaNova());
        Usuario usuario = buscar(conectado);
        tentativas.exigirLivre(usuario);
        if (!senhas.confere(troca.senhaAtual(), usuario.senhaHash())) {
            tentativas.somarErro(usuario);
            throw ErroApi.campo("senhaAtual", usuario.trocarSenha()
                    ? "A senha provisória não confere." : "A senha atual não confere.");
        }
        if (troca.senhaNova().equals(troca.senhaAtual())) {
            throw ErroApi.campo("senhaNova", "Escolha uma senha diferente da atual.");
        }
        usuarios.trocarSenha(usuario.id(), senhas.codificar(troca.senhaNova()), false);
        return buscar(conectado).sessao();
    }

    Eu eu(UsuarioSessao conectado) {
        Usuario usuario = buscar(conectado);
        return new Eu(usuario.papel(), usuario.email(), usuario.trocarSenha(),
                usuario.lojaId() == null ? null : new Eu.LojaDoUsuario(lojas.exigir(usuario.lojaId()).nome()));
    }

    private Usuario buscar(UsuarioSessao conectado) {
        return usuarios.findById(conectado.usuarioId())
                .orElseThrow(() -> new ErroApi(CodigoErro.NAO_AUTENTICADO));
    }

    private static void conferirNova(String senha) {
        int bytes = Senhas.bytes(senha);
        if (bytes < Senhas.MINIMO) {
            throw ErroApi.campo("senhaNova", "Use pelo menos 10 caracteres.");
        }
        if (bytes > Senhas.MAXIMO) {
            throw ErroApi.campo("senhaNova", "Essa senha é longa demais. Use uma menor.");
        }
    }
}
