package br.com.horto.endereco;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface LojaDominioRepositorio extends JpaRepository<LojaDominio, Long> {

    Optional<LojaDominio> findByDominioAndStatus(String dominio, StatusDominio status);

    Optional<LojaDominio> findByLojaIdAndStatus(long lojaId, StatusDominio status);

    List<LojaDominio> findByLojaIdInAndStatus(Collection<Long> lojaIds, StatusDominio status);

    boolean existsByDominio(String dominio);

    /** Confere o domínio de novo: ele pode ter sido trocado enquanto o DNS respondia. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update loja_dominio set status = 'ATIVO', verificado_em = :agora "
            + "where loja_id = :lojaId and dominio = :dominio", nativeQuery = true)
    int ativar(long lojaId, String dominio, Instant agora);
}
