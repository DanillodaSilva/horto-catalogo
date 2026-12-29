package br.com.horto.seguranca;

import jakarta.validation.constraints.NotEmpty;

record TrocaDeSenha(
        @NotEmpty(message = "Escreva a senha.") String senhaAtual,
        @NotEmpty(message = "Escreva a senha.") String senhaNova) {

    @Override
    public String toString() {
        return "TrocaDeSenha[...]";
    }
}
