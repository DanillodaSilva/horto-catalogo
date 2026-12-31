package br.com.horto.pedidos;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Toda busca leva a loja. */
interface PedidoRepositorio extends JpaRepository<Pedido, Long> {

    Optional<Pedido> findByLojaIdAndChave(long lojaId, String chave);

    Optional<Pedido> findByLojaIdAndNumero(long lojaId, int numero);

    boolean existsByLojaId(long lojaId);

    List<Pedido> findByLojaIdAndCriadoEmGreaterThanEqualAndNumeroLessThanAndStatusInOrderByNumeroDesc(
            long lojaId, Instant desde, int antesDe, Collection<StatusPedido> status, Limit limite);

    @Query("select p.status as status, count(p) as quantidade, sum(p.totalCentavos) as valor from Pedido p "
            + "where p.lojaId = :lojaId and p.criadoEm >= :desde group by p.status")
    List<PorStatus> somar(long lojaId, Instant desde);

    @Query("select p.lojaId as lojaId, count(p) as quantidade from Pedido p "
            + "where p.lojaId in :lojaIds group by p.lojaId")
    List<PorLoja> contar(Collection<Long> lojaIds);

    interface PorStatus {
        StatusPedido getStatus();

        Long getQuantidade();

        Long getValor();
    }

    interface PorLoja {
        Long getLojaId();

        Long getQuantidade();
    }
}
