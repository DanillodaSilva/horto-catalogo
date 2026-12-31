package br.com.horto.pedidos;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Toda busca leva a loja. */
interface PedidoRepositorio extends JpaRepository<Pedido, Long> {

    Optional<Pedido> findByLojaIdAndChave(long lojaId, String chave);

    Optional<Pedido> findByLojaIdAndNumero(long lojaId, int numero);

    boolean existsByLojaId(long lojaId);

    long countByLojaIdAndStatus(long lojaId, StatusPedido status);

    long countByLojaIdAndVistoEmIsNull(long lojaId);

    List<Pedido> findByLojaIdAndVistoEmIsNullOrderByIdDesc(long lojaId, Limit limite);

    /**
     * O último número também tem o maior id, porque os pedidos da loja entram um de cada vez. Pelo número, o banco
     * lê uma linha só do índice.
     */
    @Query("select p.id from Pedido p where p.lojaId = :lojaId order by p.numero desc")
    Optional<Long> ultimoId(long lojaId, Limit limite);

    /** Os de outra loja e os já vistos ficam de fora sem aviso. */
    @Modifying
    @Query("update Pedido p set p.vistoEm = :agora where p.lojaId = :lojaId and p.vistoEm is null and p.id in :ids")
    void marcarVistos(long lojaId, Collection<Long> ids, Instant agora);

    @Query("select p from Pedido p where p.lojaId = :lojaId and p.criadoEm >= :desde and p.numero < :antesDe "
            + "and p.status in :status and (:soAssinatura = false or p.clube.centavos is not null) "
            + "order by p.numero desc")
    List<Pedido> recebidos(long lojaId, Instant desde, int antesDe, Collection<StatusPedido> status,
            boolean soAssinatura, Limit limite);

    @Query("select p.status as status, count(p) as quantidade, sum(p.totalCentavos) as valor from Pedido p "
            + "where p.lojaId = :lojaId and p.criadoEm >= :desde "
            + "and (:soAssinatura = false or p.clube.centavos is not null) group by p.status")
    List<PorStatus> somarRecebidos(long lojaId, Instant desde, boolean soAssinatura);

    List<Pedido> findByLojaIdAndDataDesejadaBetweenAndStatusInOrderByDataDesejadaAscNumeroAsc(long lojaId,
            LocalDate primeiro, LocalDate ultimo, Collection<StatusPedido> status, Limit limite);

    @Query("select p.status as status, count(p) as quantidade, sum(p.totalCentavos) as valor from Pedido p "
            + "where p.lojaId = :lojaId and p.dataDesejada between :primeiro and :ultimo group by p.status")
    List<PorStatus> somarPorDia(long lojaId, LocalDate primeiro, LocalDate ultimo);

    @Query("select p.dataDesejada as data, count(p) as quantidade from Pedido p where p.lojaId = :lojaId "
            + "and p.dataDesejada between :primeiro and :ultimo and p.status <> StatusPedido.NAO_VENDEU "
            + "group by p.dataDesejada")
    List<PorData> contarPorData(long lojaId, LocalDate primeiro, LocalDate ultimo);

    @Query("select coalesce(sum(p.totalCentavos), 0) from Pedido p where p.lojaId = :lojaId "
            + "and p.status = StatusPedido.VENDIDO and p.statusEm >= :inicio and p.statusEm < :fim")
    long vendidoEntre(long lojaId, Instant inicio, Instant fim);

    @Query("select p.lojaId as lojaId, count(p) as quantidade from Pedido p "
            + "where p.lojaId in :lojaIds group by p.lojaId")
    List<PorLoja> contar(Collection<Long> lojaIds);

    @Query("select p.lojaId as lojaId, count(p) as quantidade from Pedido p "
            + "where p.lojaId in :lojaIds and p.criadoEm >= :inicio and p.criadoEm < :fim group by p.lojaId")
    List<PorLoja> contarRecebidos(Collection<Long> lojaIds, Instant inicio, Instant fim);

    @Query("select p.lojaId as lojaId, count(p) as quantidade from Pedido p "
            + "where p.lojaId in :lojaIds and p.status = StatusPedido.VENDIDO "
            + "and p.statusEm >= :inicio and p.statusEm < :fim group by p.lojaId")
    List<PorLoja> contarVendidos(Collection<Long> lojaIds, Instant inicio, Instant fim);

    interface PorData {
        LocalDate getData();

        Long getQuantidade();
    }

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
