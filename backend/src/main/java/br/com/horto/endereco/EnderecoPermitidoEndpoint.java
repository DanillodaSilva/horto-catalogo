package br.com.horto.endereco;

import org.jspecify.annotations.Nullable;
import org.springframework.boot.actuate.endpoint.annotation.Endpoint;
import org.springframework.boot.actuate.endpoint.annotation.ReadOperation;
import org.springframework.boot.actuate.endpoint.web.WebEndpointResponse;
import org.springframework.stereotype.Component;

/**
 * O proxy pergunta aqui, na porta interna, antes de pedir um certificado. Sem isso, qualquer pessoa
 * apontaria um domínio para o servidor e esgotaria o limite de certificados.
 */
@Component
@Endpoint(id = "enderecopermitido")
public class EnderecoPermitidoEndpoint {

    private final EnderecosPermitidos permitidos;

    EnderecoPermitidoEndpoint(EnderecosPermitidos permitidos) {
        this.permitidos = permitidos;
    }

    @ReadOperation
    public WebEndpointResponse<Void> conferir(@Nullable String domain) {
        return new WebEndpointResponse<>(permitidos.permite(domain) ? 200 : 404);
    }
}
