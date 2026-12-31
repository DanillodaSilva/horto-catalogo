package br.com.horto.midia;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface MidiaRepositorio extends JpaRepository<Midia, String> {

    Optional<Midia> findByIdAndLojaId(String id, long lojaId);

    boolean existsByIdAndLojaIdAndTipo(String id, long lojaId, TipoMidia tipo);

    @Query("select coalesce(sum(m.bytes), 0) from Midia m where m.lojaId = :lojaId")
    long espacoUsado(long lojaId);

    /** Em lotes, continuando depois do último id lido. */
    @Query("select m from Midia m where m.criadaEm < :limite and m.id > :depoisDe order by m.id")
    List<Midia> antigas(Instant limite, String depoisDe, Limit quantas);
}
