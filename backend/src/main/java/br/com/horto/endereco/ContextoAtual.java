package br.com.horto.endereco;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import jakarta.servlet.http.HttpServletRequest;

/** Contexto descoberto pelo {@link FiltroEndereco} para a requisição em andamento. */
public final class ContextoAtual {

    private static final String ATRIBUTO = ContextoAtual.class.getName();

    private ContextoAtual() {}

    public static ContextoEndereco de(HttpServletRequest requisicao) {
        return requisicao.getAttribute(ATRIBUTO) instanceof ContextoEndereco contexto
                ? contexto : new ContextoEndereco.Desconhecido();
    }

    public static ContextoEndereco.Loja exigirLoja(HttpServletRequest requisicao) {
        if (de(requisicao) instanceof ContextoEndereco.Loja loja) {
            return loja;
        }
        throw new ErroApi(CodigoErro.NAO_ENCONTRADO);
    }

    static void definir(HttpServletRequest requisicao, ContextoEndereco contexto) {
        requisicao.setAttribute(ATRIBUTO, contexto);
    }
}
