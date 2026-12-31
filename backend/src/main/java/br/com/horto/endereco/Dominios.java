package br.com.horto.endereco;

public interface Dominios {

    /** {@code null} se a loja não tiver domínio próprio. */
    DominioDados atual(long lojaId);

    DominioDados definir(long lojaId, String digitado);

    ResultadoDns verificar(long lojaId);

    void remover(long lojaId);
}
