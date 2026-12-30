package br.com.horto.pedidos;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.portas.MesDaLoja;
import br.com.horto.comum.portas.PedidosDaLoja;
import br.com.horto.comum.tempo.Relogio;
import br.com.horto.pedidos.PedidoRepositorio.PorData;
import br.com.horto.pedidos.PedidoRepositorio.PorLoja;
import br.com.horto.pedidos.PedidoRepositorio.PorStatus;
import br.com.horto.produtos.Produtos;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Collection;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Pedidos recebidos, vistos pelo painel. */
@Service
class PedidosServico implements PedidosDaLoja {

    private static final int POR_PAGINA = 30;
    private static final int MAXIMO_POR_DIA = 200;
    private static final int DIAS_DA_AGENDA = 7;
    private static final int MAXIMO_DE_NOVOS = 20;

    private final PedidoRepositorio pedidos;
    private final Produtos produtos;
    private final Relogio relogio;

    PedidosServico(PedidoRepositorio pedidos, Produtos produtos, Relogio relogio) {
        this.pedidos = pedidos;
        this.produtos = produtos;
        this.relogio = relogio;
    }

    /**
     * {@code status} nulo traz todos e {@code antesDe} nulo traz a primeira página. O resumo ignora os dois, mas
     * acompanha {@code soAssinatura}.
     */
    @Transactional(readOnly = true)
    PedidosPainel listar(long lojaId, String periodo, StatusPedido status, Integer antesDe, boolean soAssinatura) {
        Instant desde = inicioDo(periodo);
        return montar(lojaId, POR_PAGINA,
                pedidos.recebidos(lojaId, desde, antesDe == null ? Integer.MAX_VALUE : antesDe, escolhidos(status),
                        soAssinatura, Limit.of(POR_PAGINA + 1)),
                pedidos.somarRecebidos(lojaId, desde, soAssinatura));
    }

    /** Pelo dia desejado, na ordem em que saem. */
    @Transactional(readOnly = true)
    PedidosPainel listarPorDia(long lojaId, FaixaDeDias dias, StatusPedido status) {
        return montar(lojaId, MAXIMO_POR_DIA,
                pedidos.findByLojaIdAndDataDesejadaBetweenAndStatusInOrderByDataDesejadaAscNumeroAsc(lojaId,
                        dias.primeiro(), dias.ultimo(), escolhidos(status), Limit.of(MAXIMO_POR_DIA + 1)),
                pedidos.somarPorDia(lojaId, dias.primeiro(), dias.ultimo()));
    }

    @Transactional(readOnly = true)
    AgendaPainel agenda(long lojaId) {
        // Uma leitura só do relógio: duas poderiam cair em lados diferentes da meia-noite.
        LocalDate hoje = relogio.hoje();
        Mes mes = mesDe(hoje);
        Map<LocalDate, Long> porData = pedidos.contarPorData(lojaId, hoje, hoje.plusDays(DIAS_DA_AGENDA - 1L))
                .stream().collect(Collectors.toMap(PorData::getData, PorData::getQuantidade));
        return new AgendaPainel(YearMonth.from(hoje), pedidos.vendidoEntre(lojaId, mes.inicio(), mes.fim()),
                pedidos.countByLojaIdAndStatus(lojaId, StatusPedido.ENVIADO),
                hoje.datesUntil(hoje.plusDays(DIAS_DA_AGENDA))
                        .map(dia -> new AgendaPainel.Dia(dia, porData.getOrDefault(dia, 0L))).toList());
    }

    @Transactional(readOnly = true)
    PedidosNovos novos(long lojaId) {
        // Antes das consultas: o que chegar depois desta hora aparece na próxima.
        Instant agora = relogio.agora();
        return new PedidosNovos(agora, pedidos.countByLojaIdAndVistoEmIsNull(lojaId),
                pedidos.ultimoId(lojaId, Limit.of(1)).orElse(0L),
                pedidos.findByLojaIdAndVistoEmIsNullOrderByIdDesc(lojaId, Limit.of(MAXIMO_DE_NOVOS)).stream()
                        .map(Pedido::novo).toList());
    }

    @Transactional
    void marcarVistos(long lojaId, List<Long> ids) {
        pedidos.marcarVistos(lojaId, ids, relogio.agora());
    }

    /** Quem muda o status viu o pedido; desfazer não o torna novo outra vez. */
    @Transactional
    PedidoPainel mudarStatus(long lojaId, int numero, StatusPedido status) {
        Pedido pedido = pedidos.findByLojaIdAndNumero(lojaId, numero)
                .orElseThrow(() -> new ErroApi(CodigoErro.NAO_ENCONTRADO));
        pedido.mudarStatus(status, relogio.agora());
        return comFotos(lojaId, List.of(pedido)).getFirst();
    }

    @Override
    public Map<Long, Long> contar(Collection<Long> lojaIds) {
        return porLoja(pedidos.contar(lojaIds));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<Long, MesDaLoja> noMes(Collection<Long> lojaIds) {
        Mes mes = mesDe(relogio.hoje());
        Map<Long, Long> recebidos = porLoja(pedidos.contarRecebidos(lojaIds, mes.inicio(), mes.fim()));
        Map<Long, Long> vendidos = porLoja(pedidos.contarVendidos(lojaIds, mes.inicio(), mes.fim()));
        Map<Long, MesDaLoja> porLoja = new HashMap<>();
        lojaIds.forEach(id -> porLoja.put(id,
                new MesDaLoja(recebidos.getOrDefault(id, 0L), vendidos.getOrDefault(id, 0L))));
        return porLoja;
    }

    private PedidosPainel montar(long lojaId, int maximo, List<Pedido> achados, List<PorStatus> somas) {
        return new PedidosPainel(resumir(somas), comFotos(lojaId, achados.stream().limit(maximo).toList()),
                achados.size() > maximo, pedidos.existsByLojaId(lojaId));
    }

    private List<PedidoPainel> comFotos(long lojaId, List<Pedido> escolhidos) {
        Set<Long> ids = escolhidos.stream().flatMap(Pedido::produtos).collect(Collectors.toSet());
        Map<Long, String> fotos = produtos.fotos(lojaId, ids);
        return escolhidos.stream().map(pedido -> pedido.painel(fotos)).toList();
    }

    private static Set<StatusPedido> escolhidos(StatusPedido status) {
        return status == null ? EnumSet.allOf(StatusPedido.class) : EnumSet.of(status);
    }

    private static Map<Long, Long> porLoja(List<PorLoja> contagens) {
        return contagens.stream().collect(Collectors.toMap(PorLoja::getLojaId, PorLoja::getQuantidade));
    }

    /** O dia de hoje conta: 7 dias começam à meia-noite de seis dias atrás. */
    private Instant inicioDo(String periodo) {
        int diasAntes = switch (periodo) {
            case "7D" -> 6;
            case "30D" -> 29;
            case "TUDO" -> -1;
            default -> throw new ErroApi(CodigoErro.REQUISICAO_INVALIDA);
        };
        return diasAntes < 0 ? Instant.EPOCH : meiaNoite(relogio.hoje().minusDays(diasAntes));
    }

    private Mes mesDe(LocalDate dia) {
        LocalDate primeiro = dia.withDayOfMonth(1);
        return new Mes(meiaNoite(primeiro), meiaNoite(primeiro.plusMonths(1)));
    }

    private Instant meiaNoite(LocalDate dia) {
        return dia.atStartOfDay(relogio.fuso()).toInstant();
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

    /** {@code fim} fica de fora. */
    private record Mes(Instant inicio, Instant fim) {}
}
