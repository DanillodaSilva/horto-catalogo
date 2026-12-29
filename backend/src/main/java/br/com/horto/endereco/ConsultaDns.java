package br.com.horto.endereco;

/** Separada do restante para os testes responderem no lugar da internet. */
public interface ConsultaDns {

    RespostaDns consultar(String dominio);
}
