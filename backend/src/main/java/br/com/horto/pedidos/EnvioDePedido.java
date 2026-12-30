package br.com.horto.pedidos;

import br.com.horto.clube.Clubes;
import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.limite.LimiteUso;
import br.com.horto.comum.tempo.Relogio;
import br.com.horto.endereco.LojaDados;
import br.com.horto.endereco.LojaTravada;
import br.com.horto.endereco.Lojas;
import br.com.horto.pedidos.PedidoConflito.ClubeConferido;
import br.com.horto.pedidos.PedidoConflito.ItemConferido;
import br.com.horto.pedidos.PedidoConflito.Situacao;
import br.com.horto.produtos.ProdutoDoPedido;
import br.com.horto.produtos.Produtos;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/** Recebe o pedido do site. Preço, disponibilidade e data são sempre conferidos de novo aqui. */
@Service
class EnvioDePedido {

    private static final int MAXIMO_POR_IP = 20;
    private static final Duration JANELA_POR_IP = Duration.ofMinutes(10);

    private final PedidoRepositorio pedidos;
    private final Produtos produtos;
    private final Lojas lojas;
    private final Clubes clubes;
    private final Agenda agenda;
    private final LimiteUso limite;
    private final Relogio relogio;
    private final TransactionTemplate transacao;

    EnvioDePedido(PedidoRepositorio pedidos, Produtos produtos, Lojas lojas, Clubes clubes, Agenda agenda,
            LimiteUso limite, Relogio relogio, PlatformTransactionManager transacoes) {
        this.pedidos = pedidos;
        this.produtos = produtos;
        this.lojas = lojas;
        this.clubes = clubes;
        this.agenda = agenda;
        this.limite = limite;
        this.relogio = relogio;
        this.transacao = new TransactionTemplate(transacoes);
        // Quem esperou a trava precisa ver o pedido que o outro acabou de gravar.
        this.transacao.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);
    }

    Envio enviar(long lojaId, PedidoEntrada entrada, String ip) {
        if (entrada.itens().isEmpty() && entrada.clube() == null) {
            throw ErroApi.campo("itens", "Escolha um produto ou uma assinatura.");
        }
        if (idsDe(entrada).stream().distinct().count() < entrada.itens().size()) {
            throw ErroApi.campo("itens", "Um produto está repetido na lista.");
        }
        limite.exigir("pedidos", ip, MAXIMO_POR_IP, JANELA_POR_IP, CodigoErro.LIMITE_PEDIDOS);
        try {
            return transacao.execute(status -> gravar(lojaId, entrada));
        } catch (DataIntegrityViolationException e) {
            return transacao.execute(status -> repetido(lojaId, entrada)).orElseThrow(() -> e);
        }
    }

    /** A trava da loja é o primeiro comando: a numeração não repete e não há risco de impasse. */
    private Envio gravar(long lojaId, PedidoEntrada entrada) {
        LojaTravada travada = lojas.travarParaPedido(lojaId);
        if (travada.loja().pausada()) {
            throw new ErroApi(CodigoErro.LOJA_INDISPONIVEL);
        }
        Optional<Envio> repetido = repetido(lojaId, entrada);
        if (repetido.isPresent()) {
            return repetido.get();
        }
        Map<Long, ProdutoDoPedido> atuais = produtos.paraPedido(lojaId, idsDe(entrada)).stream()
                .collect(Collectors.toMap(ProdutoDoPedido::id, Function.identity()));
        ClubeDoPedido clube = entrada.clube() == null ? null : clubeAtual(lojaId, entrada.clube());
        conferir(travada.loja(), entrada, atuais, clube);

        List<ItemPedido> itens = entrada.itens().stream().map(item -> {
            ProdutoDoPedido produto = atuais.get(item.produtoId());
            return new ItemPedido(produto.id(), produto.nome(), produto.precoCentavos(), item.quantidade());
        }).toList();
        Pedido pedido = pedidos.saveAndFlush(new Pedido(lojaId, travada.proximoPedido(), entrada.chave(),
                StatusPedido.ENVIADO, entrada.dataDesejada(), entrada.periodo(), entrada.modalidade(), itens, clube,
                relogio.agora()));
        lojas.avancarNumero(lojaId);
        return new Envio(pedido.criado(), true);
    }

    private Optional<Envio> repetido(long lojaId, PedidoEntrada entrada) {
        return pedidos.findByLojaIdAndChave(lojaId, entrada.chave())
                .map(pedido -> new Envio(pedido.criado(), false));
    }

    /** Nulo se a loja não oferece mais essa assinatura. */
    private ClubeDoPedido clubeAtual(long lojaId, PedidoEntrada.Clube pedido) {
        return clubes.valor(lojaId, pedido.tamanho(), pedido.ritmo())
                .map(valor -> new ClubeDoPedido(pedido.tamanho(), pedido.ritmo(), valor.nome(), valor.centavos()))
                .orElse(null);
    }

    private void conferir(LojaDados loja, PedidoEntrada entrada, Map<Long, ProdutoDoPedido> atuais,
            ClubeDoPedido clube) {
        List<ItemConferido> itens = entrada.itens().stream()
                .map(item -> conferir(item.produtoId(), atuais.get(item.produtoId())))
                .toList();
        long totalDosItens = 0;
        for (int i = 0; i < itens.size(); i++) {
            if (itens.get(i).situacao() == Situacao.OK) {
                totalDosItens += itens.get(i).precoCentavos() * entrada.itens().get(i).quantidade();
            }
        }
        DatasPedido datas = agenda.de(loja);
        boolean modalidadeAceita = entrada.modalidade() == Modalidade.RETIRADA
                ? loja.fazRetirada() : loja.fazEntrega();

        CodigoErro conflito = null;
        if (itens.stream().anyMatch(item -> item.situacao() != Situacao.OK)) {
            conflito = CodigoErro.ITEM_EM_FALTA;
        } else if (!modalidadeAceita) {
            conflito = CodigoErro.MODALIDADE_INDISPONIVEL;
        } else if (totalDosItens != entrada.totalVistoCentavos() - entrada.clubeVistoCentavos()) {
            conflito = CodigoErro.PRECO_MUDOU;
        } else if (entrada.clube() != null
                && (clube == null || !clube.centavos().equals(entrada.clube().vistoCentavos()))) {
            conflito = CodigoErro.ASSINATURA_MUDOU;
        } else if (!datas.aceita(entrada.dataDesejada())) {
            conflito = CodigoErro.DATA_INVALIDA;
        }
        if (conflito != null) {
            long total = totalDosItens + (clube == null ? 0 : clube.centavos());
            throw new ErroApi(conflito, new PedidoConflito(itens, total, loja.fazRetirada(), loja.fazEntrega(),
                    datas, clubes.publico(loja.id()), entrada.clube() == null ? null : conferido(clube)));
        }
    }

    private static ClubeConferido conferido(ClubeDoPedido clube) {
        return clube == null ? new ClubeConferido(Situacao.INDISPONIVEL, null)
                : new ClubeConferido(Situacao.OK, clube.centavos());
    }

    private static ItemConferido conferir(long id, ProdutoDoPedido produto) {
        if (produto == null) {
            return new ItemConferido(id, Situacao.INDISPONIVEL, null);
        }
        return produto.emFalta() ? new ItemConferido(id, Situacao.EM_FALTA, null)
                : new ItemConferido(id, Situacao.OK, produto.precoCentavos());
    }

    private static List<Long> idsDe(PedidoEntrada entrada) {
        return entrada.itens().stream().map(PedidoEntrada.Item::produtoId).toList();
    }

    record Envio(PedidoCriado pedido, boolean novo) {}
}
