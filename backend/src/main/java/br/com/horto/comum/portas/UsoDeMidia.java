package br.com.horto.comum.portas;

import java.util.Collection;
import java.util.Set;

/** Diz quais fotos estão em uso. Cada pacote que guarda um id de foto implementa a sua. */
public interface UsoDeMidia {

    Set<String> emUso(Collection<String> midiaIds);
}
