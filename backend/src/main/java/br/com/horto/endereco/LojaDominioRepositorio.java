package br.com.horto.endereco;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface LojaDominioRepositorio extends JpaRepository<LojaDominio, Long> {

    Optional<LojaDominio> findByDominioAndStatus(String dominio, StatusDominio status);

    Optional<LojaDominio> findByLojaIdAndStatus(long lojaId, StatusDominio status);

    List<LojaDominio> findByLojaIdInAndStatus(Collection<Long> lojaIds, StatusDominio status);

    List<LojaDominio> findByStatus(StatusDominio status);

    boolean existsByDominio(String dominio);

    /** Confere o domínio de novo: ele pode ter sido trocado enquanto o DNS respondia. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update loja_dominio set status = 'ATIVO', verificado_em = :agora, "
            + "conferencias_erradas = 0 "
            + "where loja_id = :lojaId and dominio = :dominio", nativeQuery = true)
    int ativar(long lojaId, String dominio, Instant agora);

    @Transactional
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update loja_dominio set conferencias_erradas = 0 "
            + "where loja_id = :lojaId and dominio = :dominio and status = 'ATIVO'", nativeQuery = true)
    int zerarErradas(long lojaId, String dominio);

    @Transactional
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update loja_dominio set conferencias_erradas = conferencias_erradas + 1 "
            + "where loja_id = :lojaId and dominio = :dominio and status = 'ATIVO'", nativeQuery = true)
    int somarErrada(long lojaId, String dominio);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update loja_dominio set status = 'PENDENTE', verificado_em = null, conferencias_erradas = 0 "
            + "where loja_id = :lojaId and dominio = :dominio and status = 'ATIVO' "
            + "and conferencias_erradas >= :maximo", nativeQuery = true)
    int rebaixar(long lojaId, String dominio, int maximo);
}
