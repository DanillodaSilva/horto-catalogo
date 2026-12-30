package br.com.horto.clube;

import java.util.Optional;

public interface Clubes {

    /** {@code null} se a assinatura está desligada ou sem tamanho. */
    ClubePublico publico(long lojaId);

    /** Vazio se a assinatura está desligada ou sem esse tamanho. */
    Optional<ValorDoClube> valor(long lojaId, TamanhoDoClube tamanho, RitmoDoClube ritmo);

    ClubePainel painel(long lojaId);

    ClubePainel salvar(long lojaId, ClubeEntrada entrada);
}
