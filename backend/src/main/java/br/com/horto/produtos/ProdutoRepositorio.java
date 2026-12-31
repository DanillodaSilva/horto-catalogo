package br.com.horto.produtos;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

/** Toda busca leva a loja e deixa os excluídos de fora. */
interface ProdutoRepositorio extends JpaRepository<Produto, Long> {

    List<Produto> findByLojaIdAndExcluidoEmIsNullOrderByCriadoEmDescIdDesc(long lojaId, Limit limite);

    List<Produto> findByLojaIdAndExcluidoEmIsNullAndIdIn(long lojaId, Collection<Long> ids);

    long countByLojaIdAndExcluidoEmIsNull(long lojaId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Produto p where p.id = :id and p.lojaId = :lojaId and p.excluidoEm is null")
    Optional<Produto> travar(long lojaId, long id);

    @Query("select p.midiaId from Produto p where p.lojaId = :lojaId and p.excluidoEm is null "
            + "and p.midiaId is not null order by p.criadoEm desc, p.id desc")
    List<String> fotos(long lojaId, Limit limite);

    @Query("select p.id as id, p.midiaId as midiaId from Produto p where p.lojaId = :lojaId and p.id in :ids "
            + "and p.excluidoEm is null and p.midiaId is not null")
    List<FotoAtual> fotosDe(long lojaId, Collection<Long> ids);

    @Query("select p.midiaId from Produto p where p.midiaId in :midiaIds")
    Set<String> fotosEmUso(Collection<String> midiaIds);

    @Query("select p.lojaId as lojaId, count(p) as quantidade from Produto p "
            + "where p.lojaId in :lojaIds and p.excluidoEm is null group by p.lojaId")
    List<PorLoja> contar(Collection<Long> lojaIds);

    interface FotoAtual {
        Long getId();

        String getMidiaId();
    }

    interface PorLoja {
        Long getLojaId();

        Long getQuantidade();
    }
}
