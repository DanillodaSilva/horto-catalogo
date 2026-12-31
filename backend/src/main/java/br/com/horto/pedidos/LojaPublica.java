package br.com.horto.pedidos;

import br.com.horto.clube.ClubePublico;
import br.com.horto.comum.portas.ProdutoPublico;
import br.com.horto.endereco.Visual;
import java.util.List;

record LojaPublica(String nome, String cidade, String whatsapp, String endereco, Visual visual,
        boolean fazRetirada, boolean fazEntrega, DatasPedido datas, List<ProdutoPublico> produtos,
        ClubePublico clube) {}
