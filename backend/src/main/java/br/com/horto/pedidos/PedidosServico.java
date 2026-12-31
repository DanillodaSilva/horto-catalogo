package br.com.horto.pedidos;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.portas.PedidosDaLoja;
import br.com.horto.comum.tempo.Relogio;
import br.com.horto.pedidos.PedidoRepositorio.PorLoja;
import br.com.horto.pedidos.PedidoRepositorio.PorStatus;
import java.time.Instant;
import java.util.Collection;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Pedidos recebidos, vistos pelo painel. */
@Service
class PedidosServico implements PedidosDaLoja {

    private static final int POR_PAGINA = 30;

    private final PedidoRepositorio pedidos;
    private final Relogio relogio;

    PedidosServico(PedidoRepositorio pedidos, Relogio relogio) {
        this.pedidos = pedidos;
        this.relogio = relogio;
    }

    /** {@code status} nulo traz todos e {@code antesDe} nulo traz a primeira página. O resumo ignora os dois. */
    @Transactional(readOnly = true)
    PedidosPainel listar(long lojaId, String periodo, StatusPedido status, Integer antesDe) {
        Instant desde = inicioDo(periodo);
        List<Pedido> achados = pedidos
                .findByLojaIdAndCriadoEmGreaterThanEqualAndNumeroLessThanAndStatusInOrderByNumeroDesc(lojaId, desde,
                        antesDe == null ? Integer.MAX_VALUE : antesDe,
                        status == null ? EnumSet.allOf(StatusPedido.class) : EnumSet.of(status),
                        Limit.of(POR_PAGINA + 1));
        return new PedidosPainel(resumir(pedidos.somar(lojaId, desde)),
                achados.stream().limit(POR_PAGINA).map(Pedido::painel).toList(),
                achados.size() > POR_PAGINA, pedidos.existsByLojaId(lojaId));
    }

    @Transactional
    PedidoPainel mudarStatus(long lojaId, int numero, StatusPedido status) {
        Pedido pedido = pedidos.findByLojaIdAndNumero(lojaId, numero)
                .orElseThrow(() -> new ErroApi(CodigoErro.NAO_ENCONTRADO));
        pedido.mudarStatus(status, relogio.agora());
        return pedido.painel();
    }

    @Override
    public Map<Long, Long> contar(Collection<Long> lojaIds) {
        return pedidos.contar(lojaIds).stream()
                .collect(Collectors.toMap(PorLoja::getLojaId, PorLoja::getQuantidade));
    }

    /** O dia de hoje conta: 7 dias começam à meia-noite de seis dias atrás. */
    private Instant inicioDo(String periodo) {
        int diasAntes = switch (periodo) {
            case "7D" -> 6;
            case "30D" -> 29;
            case "TUDO" -> -1;
            default -> throw new ErroApi(CodigoErro.REQUISICAO_INVALIDA);
        };
        return diasAntes < 0 ? Instant.EPOCH
                : relogio.hoje().minusDays(diasAntes).atStartOfDay(relogio.fuso()).toInstant();
    }

    private static PedidosPainel.Resumo resumir(List<PorStatus> somas) {
        long recebidos = 0;
        long vendidos = 0;
        long valor = 0;
        for (PorStatus soma : somas) {
            recebidos += soma.getQuantidade();
            if (soma.getStatus() == StatusPedido.VENDIDO) {
                vendidos = soma.getQuantidade();
                valor = soma.getValor();
            }
        }
        return new PedidosPainel.Resumo(recebidos, vendidos, valor);
    }
}
