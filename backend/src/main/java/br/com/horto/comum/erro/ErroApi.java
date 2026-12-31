package br.com.horto.comum.erro;

import java.util.Map;

public class ErroApi extends RuntimeException {

    private final CodigoErro codigo;
    private final transient Map<String, String> campos;
    private final transient Object dados;

    public ErroApi(CodigoErro codigo) {
        this(codigo, Map.of(), null);
    }

    public ErroApi(CodigoErro codigo, Map<String, String> campos) {
        this(codigo, campos, null);
    }

    public ErroApi(CodigoErro codigo, Object dados) {
        this(codigo, Map.of(), dados);
    }

    private ErroApi(CodigoErro codigo, Map<String, String> campos, Object dados) {
        super(codigo.name());
        this.codigo = codigo;
        this.campos = campos;
        this.dados = dados;
    }

    public static ErroApi campo(String campo, String mensagem) {
        return new ErroApi(CodigoErro.VALIDACAO, Map.of(campo, mensagem));
    }

    public CodigoErro codigo() {
        return codigo;
    }

    public Map<String, String> campos() {
        return campos;
    }

    public Object dados() {
        return dados;
    }
}
