package br.com.horto.pedidos;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.hibernate.annotations.BatchSize;

/** Sem nenhum dado de quem pediu. Depois de gravado, só o status muda. */
@Entity
@Table(name = "pedido")
class Pedido {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long lojaId;
    private int numero;
    private String chave;

    @Enumerated(EnumType.STRING)
    private StatusPedido status;

    private long totalCentavos;
    private LocalDate dataDesejada;

    /** Nulo só nos pedidos de antes de existir essa escolha. */
    @Enumerated(EnumType.STRING)
    private PeriodoDoDia periodo;

    @Enumerated(EnumType.STRING)
    private Modalidade modalidade;

    /** Nulo se o pedido não tem assinatura. */
    @Embedded
    private ClubeDoPedido clube;

    private Instant criadoEm;
    private Instant statusEm;

    @ElementCollection
    @CollectionTable(name = "pedido_item", joinColumns = @JoinColumn(name = "pedido_id"))
    @OrderColumn(name = "ordem")
    @BatchSize(size = 31)
    private List<ItemPedido> itens;

    protected Pedido() {}

    Pedido(long lojaId, int numero, String chave, StatusPedido status, LocalDate dataDesejada,
            PeriodoDoDia periodo, Modalidade modalidade, List<ItemPedido> itens, ClubeDoPedido clube,
            Instant criadoEm) {
        this.lojaId = lojaId;
        this.numero = numero;
        this.chave = chave;
        this.status = status;
        this.totalCentavos = itens.stream().mapToLong(ItemPedido::subtotal).sum()
                + (clube == null ? 0 : clube.centavos());
        this.dataDesejada = dataDesejada;
        this.periodo = periodo;
        this.modalidade = modalidade;
        this.clube = clube;
        this.itens = itens;
        // A mesma precisão do banco, para a resposta não mudar na leitura seguinte.
        this.criadoEm = criadoEm.truncatedTo(ChronoUnit.MICROS);
        this.statusEm = this.criadoEm;
    }

    void mudarStatus(StatusPedido novo, Instant agora) {
        if (status != novo) {
            status = novo;
            statusEm = agora.truncatedTo(ChronoUnit.MICROS);
        }
    }

    Stream<Long> produtos() {
        return itens.stream().map(ItemPedido::produtoId);
    }

    PedidoCriado criado() {
        return new PedidoCriado(numero, itens.stream()
                .map(i -> new PedidoCriado.ItemDoPedido(i.nome(), i.precoCentavos(), i.quantidade(), i.subtotal()))
                .toList(), totalCentavos, dataDesejada, periodo, modalidade, clube);
    }

    PedidoPainel painel(Map<Long, String> fotos) {
        return new PedidoPainel(numero, itens.stream()
                .map(i -> new PedidoPainel.Item(i.nome(), i.precoCentavos(), i.quantidade(), i.subtotal(),
                        fotos.get(i.produtoId())))
                .toList(), totalCentavos, dataDesejada, periodo, modalidade, clube, status, criadoEm, statusEm);
    }
}
