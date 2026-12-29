package br.com.horto.demo;

import br.com.horto.comum.portas.Categoria;
import br.com.horto.endereco.Cores;
import br.com.horto.endereco.Letra;
import br.com.horto.endereco.Modelo;
import br.com.horto.pedidos.Modalidade;
import br.com.horto.pedidos.StatusPedido;
import java.util.List;

/** Formato de {@code db/demo/hortos.json}. As fotos são nomes de arquivos de {@code db/demo/fotos}. */
record HortoDeExemplo(String slug, String nome, String cidade, String whatsapp, String email, Dominio dominio,
        Aparencia visual, List<Produto> produtos, List<Pedido> pedidos) {

    record Arquivo(List<HortoDeExemplo> hortos) {}

    record Dominio(String dominio) {}

    record Aparencia(Modelo modelo, Cores cores, Letra letra, int cantos, String capa, String logo, String frase,
            String apoio, String sobre) {}

    record Produto(String nome, Categoria categoria, long precoCentavos, String descricao, String tamanho,
            String cuidados, String foto, boolean emFalta) {}

    record Pedido(int numero, StatusPedido status, Modalidade modalidade, int criadoHaDias, int dataEmDias,
            List<Item> itens) {}

    record Item(String produto, int quantidade) {}
}
