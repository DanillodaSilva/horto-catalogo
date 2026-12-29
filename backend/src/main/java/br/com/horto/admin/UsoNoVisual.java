package br.com.horto.admin;

import br.com.horto.comum.portas.UsoDeMidia;
import br.com.horto.endereco.LojaDados;
import br.com.horto.endereco.Lojas;
import java.util.Collection;
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/** Capas e logos em uso. */
@Component
class UsoNoVisual implements UsoDeMidia {

    private final Lojas lojas;

    UsoNoVisual(Lojas lojas) {
        this.lojas = lojas;
    }

    @Override
    public Set<String> emUso(Collection<String> midiaIds) {
        Set<String> procuradas = new HashSet<>(midiaIds);
        return lojas.visuais(lojas.todas().stream().map(LojaDados::id).toList()).values().stream()
                .flatMap(visual -> Stream.of(visual.capaId(), visual.logoId()).filter(Objects::nonNull))
                .filter(procuradas::contains)
                .collect(Collectors.toSet());
    }
}
