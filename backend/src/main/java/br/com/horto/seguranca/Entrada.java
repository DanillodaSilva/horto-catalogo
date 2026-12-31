package br.com.horto.seguranca;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

record Entrada(
        @NotBlank(message = "Escreva o seu e-mail.")
        @Size(max = 160, message = "Coloque um e-mail válido.") String email,
        @NotBlank(message = "Escreva a sua senha.") String senha) {

    /** A senha nunca aparece, nem se alguém registrar o objeto por engano. */
    @Override
    public String toString() {
        return "Entrada[...]";
    }
}
