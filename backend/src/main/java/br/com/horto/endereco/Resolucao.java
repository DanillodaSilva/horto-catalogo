package br.com.horto.endereco;

/** {@code redirecionarPara} é o endereço oficial quando o acessado não é ele; senão, {@code null}. */
record Resolucao(ContextoEndereco contexto, String redirecionarPara) {

    static final Resolucao DESCONHECIDA = de(new ContextoEndereco.Desconhecido());

    static Resolucao de(ContextoEndereco contexto) {
        return new Resolucao(contexto, null);
    }
}
