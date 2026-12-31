package br.com.horto.admin;

import br.com.horto.endereco.DominioDados;
import br.com.horto.endereco.StatusDominio;
import java.time.Instant;
import java.util.List;

/** {@code registros} é o que o dono do domínio precisa criar. */
record Dominio(String dominio, StatusDominio status, Instant verificadoEm, List<Registro> registros) {

    record Registro(String tipo, String nome, String valor) {}

    static Dominio de(DominioDados dados, String ipPublico) {
        if (dados == null) {
            return null;
        }
        return new Dominio(dados.dominio(), dados.status(), dados.verificadoEm(), List.of(
                new Registro("A", dados.dominio(), ipPublico),
                new Registro("CNAME", "www." + dados.dominio(), dados.dominio())));
    }
}
