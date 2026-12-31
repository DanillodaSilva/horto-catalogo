package br.com.horto.endereco;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface LojaVisualRepositorio extends JpaRepository<LojaVisual, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from LojaVisual v where v.lojaId = :lojaId")
    Optional<LojaVisual> travar(long lojaId);
}
