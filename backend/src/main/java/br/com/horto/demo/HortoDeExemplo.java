package br.com.horto.demo;

import br.com.horto.clube.ClubeEntrada;
import br.com.horto.clube.RitmoDoClube;
import br.com.horto.clube.TamanhoDoClube;
import br.com.horto.comum.portas.Categoria;
import br.com.horto.comum.portas.CorDaFlor;
import br.com.horto.comum.portas.Luz;
import br.com.horto.comum.portas.Ocasiao;
import br.com.horto.endereco.Cores;
import br.com.horto.endereco.Modelo;
import br.com.horto.pedidos.Modalidade;
import br.com.horto.pedidos.PeriodoDoDia;
import br.com.horto.pedidos.StatusPedido;
import java.util.List;

/** Formato de {@code db/demo/hortos.json}. As fotos são nomes de arquivos de {@code db/demo/fotos}. */
record HortoDeExemplo(String slug, String nome, String cidade, String whatsapp, String email, String dominio,
        Aparencia visual, ClubeEntrada clube, List<Produto> produtos, List<Pedido> pedidos) {

    record Arquivo(List<HortoDeExemplo> hortos) {}

    /** Letra, cantos, frase e apoio são os do estilo. */
    record Aparencia(Modelo modelo, Cores cores, String capa, String sobre) {}

    record Produto(String nome, Categoria categoria, long precoCentavos, String descricao, String foto,
            List<Ocasiao> ocasioes, List<Luz> luz, CorDaFlor cor) {}

    record Pedido(int numero, StatusPedido status, PeriodoDoDia periodo, Modalidade modalidade, int criadoHaDias,
            int dataEmDias, List<Item> itens, Assinatura clube) {}

    record Item(String produto, int quantidade) {}

    record Assinatura(TamanhoDoClube tamanho, RitmoDoClube ritmo) {}
}
