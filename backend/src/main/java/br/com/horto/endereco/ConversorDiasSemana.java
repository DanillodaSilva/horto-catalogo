package br.com.horto.endereco;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.util.Arrays;
import java.util.Collection;
import java.util.Collections;
import java.util.EnumSet;
import java.util.Set;
import java.util.stream.Collectors;

/** Coluna {@code SET} do MySQL. */
@Converter
class ConversorDiasSemana implements AttributeConverter<Set<DiaSemana>, String> {

    @Override
    public String convertToDatabaseColumn(Set<DiaSemana> dias) {
        return dias == null ? null
                : dias.stream().sorted().map(DiaSemana::name).collect(Collectors.joining(","));
    }

    @Override
    public Set<DiaSemana> convertToEntityAttribute(String coluna) {
        return coluna == null || coluna.isEmpty() ? Set.of()
                : emOrdem(Arrays.stream(coluna.split(",")).map(DiaSemana::valueOf).toList());
    }

    static Set<DiaSemana> emOrdem(Collection<DiaSemana> dias) {
        return Collections.unmodifiableSet(EnumSet.copyOf(dias));
    }
}
