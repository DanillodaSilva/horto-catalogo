package br.com.horto.pedidos;

import br.com.horto.comum.erro.CodigoErro;
import br.com.horto.comum.erro.ErroApi;
import br.com.horto.comum.tempo.Relogio;
import br.com.horto.endereco.LojaTravada;
import br.com.horto.endereco.Lojas;
import br.com.horto.produtos.ProdutoDoPedido;
import br.com.horto.produtos.Produtos;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Grava pedidos com data no passado, o que o site nunca aceitaria. Só existe na demonstração. */
@Component
@Profile("demo")
public class PedidosDeExemplo {

    private final PedidoRepositorio pedidos;
    private final Produtos produtos;
    private final Lojas lojas;
    private final Relogio relogio;

    PedidosDeExemplo(PedidoRepositorio pedidos, Produtos produtos, Lojas lojas, Relogio relogio) {
        this.pedidos = pedidos;
        this.produtos = produtos;
        this.lojas = lojas;
        this.relogio = relogio;
    }

    /** {@code quantidades} vai do id do produto para as unidades, na ordem dos itens. */
    @Transactional
    public void gravar(long lojaId, int numero, StatusPedido status, Modalidade modalidade, int criadoHaDias,
            int dataEmDias, Map<Long, Integer> quantidades) {
        LojaTravada travada = lojas.travarParaPedido(lojaId);
        if (travada.proximoPedido() != numero) {
            throw new IllegalStateException("Pedidos de exemplo fora de ordem: esperado o número "
                    + travada.proximoPedido() + ".");
        }
        Map<Long, ProdutoDoPedido> atuais = produtos.paraPedido(lojaId, quantidades.keySet()).stream()
                .collect(Collectors.toMap(ProdutoDoPedido::id, Function.identity()));
        List<ItemPedido> itens = quantidades.entrySet().stream().map(item -> {
            ProdutoDoPedido produto = atuais.get(item.getKey());
            if (produto == null) {
                throw new ErroApi(CodigoErro.NAO_ENCONTRADO);
            }
            return new ItemPedido(produto.id(), produto.nome(), produto.precoCentavos(), item.getValue());
        }).toList();
        pedidos.saveAndFlush(new Pedido(lojaId, numero, UUID.randomUUID().toString(), status,
                relogio.hoje().plusDays(dataEmDias), modalidade, itens,
                relogio.agora().minus(Duration.ofDays(criadoHaDias))));
        lojas.avancarNumero(lojaId);
    }
}
