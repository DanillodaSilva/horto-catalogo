package br.com.horto.demo;

import br.com.horto.endereco.Dominios;
import br.com.horto.endereco.Lojas;
import br.com.horto.endereco.NovaLoja;
import br.com.horto.endereco.Visual;
import br.com.horto.midia.Midias;
import br.com.horto.midia.TipoMidia;
import br.com.horto.pedidos.PedidosDeExemplo;
import br.com.horto.produtos.ProdutoEntrada;
import br.com.horto.produtos.ProdutoPainel;
import br.com.horto.produtos.Produtos;
import br.com.horto.seguranca.Acessos;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * Cria os hortos de demonstração em um banco sem nenhuma loja, tudo ou nada. O perfil {@code demo} não sobe
 * junto com {@code prod}.
 */
@Component
@Profile("demo")
class CargaDemo implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CargaDemo.class);

    private final Lojas lojas;
    private final Acessos acessos;
    private final Dominios dominios;
    private final Midias midias;
    private final Produtos produtos;
    private final PedidosDeExemplo pedidos;
    private final PasswordEncoder codificador;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transacao;
    private final JsonMapper json;
    private final String senha;

    CargaDemo(Lojas lojas, Acessos acessos, Dominios dominios, Midias midias, Produtos produtos,
            PedidosDeExemplo pedidos, PasswordEncoder codificador, JdbcTemplate jdbc, TransactionTemplate transacao,
            JsonMapper json, @Value("${app.demo-senha}") String senha) {
        this.lojas = lojas;
        this.acessos = acessos;
        this.dominios = dominios;
        this.midias = midias;
        this.produtos = produtos;
        this.pedidos = pedidos;
        this.codificador = codificador;
        this.jdbc = jdbc;
        this.transacao = transacao;
        this.json = json;
        this.senha = senha;
    }

    @Override
    public void run(ApplicationArguments argumentos) {
        if (!lojas.todas().isEmpty()) {
            return;
        }
        int bytes = senha.getBytes(StandardCharsets.UTF_8).length;
        if (bytes < 10 || bytes > 72) {
            throw new IllegalStateException("DEMO_SENHA precisa ter de 10 a 72 bytes.");
        }
        List<HortoDeExemplo> hortos = ler();
        transacao.executeWithoutResult(status -> hortos.forEach(this::criar));
        log.info("Demonstração: {} hortos criados.", hortos.size());
    }

    private List<HortoDeExemplo> ler() {
        try (InputStream arquivo = new ClassPathResource("db/demo/hortos.json").getInputStream()) {
            return json.readValue(arquivo, HortoDeExemplo.Arquivo.class).hortos();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private void criar(HortoDeExemplo horto) {
        HortoDeExemplo.Aparencia visual = horto.visual();
        long id = lojas.criar(new NovaLoja(horto.slug(), horto.nome(), horto.cidade(), horto.whatsapp(),
                visual.modelo(), visual.cores())).id();
        acessos.criarParaLoja(id, horto.email());
        definirSenha(id);
        lojas.alterarVisual(id, new Visual(visual.modelo(), visual.cores(), visual.letra(), visual.cantos(),
                foto(id, TipoMidia.CAPA, visual.capa()), foto(id, TipoMidia.LOGO, visual.logo()), visual.frase(),
                visual.apoio(), visual.sobre()), lojas.visual(id).versao());
        if (horto.dominio() != null) {
            dominios.definir(id, horto.dominio().dominio());
        }

        Map<String, Long> ids = new HashMap<>();
        // O catálogo mostra o mais novo primeiro, e o arquivo está na ordem da tela.
        for (HortoDeExemplo.Produto produto : horto.produtos().reversed()) {
            ids.put(produto.nome(), criar(id, produto));
        }
        for (HortoDeExemplo.Pedido pedido : horto.pedidos()) {
            Map<Long, Integer> quantidades = new LinkedHashMap<>();
            pedido.itens().forEach(item -> quantidades.put(ids.get(item.produto()), item.quantidade()));
            pedidos.gravar(id, pedido.numero(), pedido.status(), pedido.modalidade(), pedido.criadoHaDias(),
                    pedido.dataEmDias(), quantidades);
        }
    }

    private long criar(long lojaId, HortoDeExemplo.Produto produto) {
        ProdutoPainel criado = produtos.criar(lojaId, new ProdutoEntrada(produto.nome(), produto.categoria(),
                produto.precoCentavos(), produto.descricao(), produto.tamanho(), produto.cuidados(),
                foto(lojaId, TipoMidia.PRODUTO, produto.foto()), null));
        if (produto.emFalta()) {
            produtos.mudarVenda(lojaId, criado.id(), false);
        }
        return criado.id();
    }

    /**
     * A senha provisória sorteada é descartada e vale a de {@code DEMO_SENHA}, sem troca obrigatória. Fica
     * aqui, e não em {@code seguranca}, para nenhum outro perfil ter como pular a troca.
     */
    private void definirSenha(long lojaId) {
        jdbc.update("update usuario set senha_hash = ?, trocar_senha = false where loja_id = ? and papel = 'LOJA'",
                codificador.encode(senha), lojaId);
    }

    private String foto(long lojaId, TipoMidia tipo, String nome) {
        if (nome == null) {
            return null;
        }
        try {
            return midias.receber(lojaId, tipo, FotoDoPacote.abrir(nome));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
