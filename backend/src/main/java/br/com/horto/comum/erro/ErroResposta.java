package br.com.horto.comum.erro;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.Map;

public record ErroResposta(CodigoErro codigo, String mensagem, Map<String, String> campos,
        @JsonInclude(JsonInclude.Include.NON_NULL) Object dados) {

    static ErroResposta de(CodigoErro codigo) {
        return new ErroResposta(codigo, codigo.mensagem(), Map.of(), null);
    }
}
