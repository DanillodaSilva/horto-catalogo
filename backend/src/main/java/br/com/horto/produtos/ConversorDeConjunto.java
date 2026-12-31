package br.com.horto.produtos;

import br.com.horto.comum.portas.Luz;
import br.com.horto.comum.portas.Ocasiao;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.stream.Collectors;

/** Coluna {@code SET} do MySQL. A lista fica sempre na ordem do banco, e a vazia é gravada como {@code ''}. */
abstract class ConversorDeConjunto<E extends Enum<E>> implements AttributeConverter<List<E>, String> {

    private final Class<E> tipo;

    ConversorDeConjunto(Class<E> tipo) {
        this.tipo = tipo;
    }

    @Override
    public String convertToDatabaseColumn(List<E> marcados) {
        return marcados == null ? null : marcados.stream().map(E::name).collect(Collectors.joining(","));
    }

    @Override
    public List<E> convertToEntityAttribute(String coluna) {
        return coluna == null || coluna.isEmpty() ? List.of()
                : emOrdem(Arrays.stream(coluna.split(",")).map(nome -> Enum.valueOf(tipo, nome)).toList());
    }

    static <E extends Enum<E>> List<E> emOrdem(Collection<E> marcados) {
        return marcados.stream().sorted().toList();
    }

    @Converter
    static class DeOcasioes extends ConversorDeConjunto<Ocasiao> {
        DeOcasioes() {
            super(Ocasiao.class);
        }
    }

    @Converter
    static class DeLuz extends ConversorDeConjunto<Luz> {
        DeLuz() {
            super(Luz.class);
        }
    }
}
