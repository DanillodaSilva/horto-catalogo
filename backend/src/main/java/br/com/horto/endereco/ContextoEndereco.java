package br.com.horto.endereco;

/** O que o endereço acessado abre. */
public sealed interface ContextoEndereco {

    record Admin() implements ContextoEndereco {}

    record Painel() implements ContextoEndereco {}

    record Loja(long lojaId, String slug, boolean pausada) implements ContextoEndereco {}

    record Neutro() implements ContextoEndereco {}

    record Desconhecido() implements ContextoEndereco {}
}
