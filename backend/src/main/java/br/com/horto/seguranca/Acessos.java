package br.com.horto.seguranca;

import java.util.Collection;
import java.util.Map;

/** Contas dos hortos, para uso da administração. */
public interface Acessos {

    /** Devolve a senha provisória, que não fica guardada em lugar nenhum. */
    String criarParaLoja(long lojaId, String email);

    /** Troca a senha, zera o bloqueio e encerra as sessões. */
    String gerarNovaSenha(long lojaId);

    void alterarEmail(long lojaId, String email);

    Map<Long, String> emails(Collection<Long> lojaIds);

    void encerrarSessoes(long lojaId);
}
