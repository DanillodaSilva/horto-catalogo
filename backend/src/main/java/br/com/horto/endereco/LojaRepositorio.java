package br.com.horto.endereco;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface LojaRepositorio extends JpaRepository<Loja, Long> {

    Optional<Loja> findBySlug(String slug);

    boolean existsBySlug(String slug);

    List<Loja> findAllByOrderByNomeAscIdAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from Loja l where l.id = :id")
    Optional<Loja> travar(long id);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = "update loja set status = :status where id = :id", nativeQuery = true)
    int alterarStatus(long id, String status);
}
