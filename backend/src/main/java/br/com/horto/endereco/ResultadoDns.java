package br.com.horto.endereco;

import java.util.List;
import java.util.Set;
import java.util.stream.Stream;

public record ResultadoDns(Situacao situacao, List<String> encontrados) {

    public enum Situacao { ATIVO, OUTRO_DESTINO, SEM_REGISTRO, SEM_RESPOSTA }

    /** Um registro sobrando, mesmo com o certo presente, levaria parte das visitas a outro servidor. */
    static ResultadoDns avaliar(RespostaDns resposta, String ipPublico) {
        var encontrados = Stream.concat(resposta.a().stream(), resposta.aaaa().stream()).distinct().toList();
        Situacao situacao;
        if (!resposta.respondeu()) {
            situacao = Situacao.SEM_RESPOSTA;
        } else if (encontrados.isEmpty()) {
            situacao = Situacao.SEM_REGISTRO;
        } else if (Set.copyOf(encontrados).equals(Set.of(ipPublico))) {
            situacao = Situacao.ATIVO;
        } else {
            situacao = Situacao.OUTRO_DESTINO;
        }
        return new ResultadoDns(situacao, encontrados);
    }
}
