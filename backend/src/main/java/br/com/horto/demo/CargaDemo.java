package br.com.horto.demo;

import br.com.horto.clube.Clubes;
import br.com.horto.comum.portas.ProdutosDaLoja;
import br.com.horto.endereco.Cores;
import br.com.horto.endereco.Dominios;
import br.com.horto.endereco.LojaDados;
import br.com.horto.endereco.Lojas;
import br.com.horto.endereco.Modelo;
import br.com.horto.endereco.NovaLoja;
import br.com.horto.endereco.Visual;
import br.com.horto.endereco.VisualDados;
import br.com.horto.midia.Midias;
import br.com.horto.midia.TipoMidia;
import br.com.horto.pedidos.PedidosDeExemplo;
import br.com.horto.produtos.ProdutoEntrada;
import br.com.horto.produtos.Produtos;
import br.com.horto.seguranca.Acessos;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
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
 * Cria os hortos de demonstração que faltam, procurando pelo endereço, e veste os três primeiros com os estilos
 * novos uma única vez. Nunca apaga nada nem toca em outro horto. O perfil {@code demo} não sobe junto com
 * {@code prod}.
 */
@Component
@Profile("demo")
class CargaDemo implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CargaDemo.class);
    /** Já existiam antes dos estilos novos. */
    private static final Set<String> ANTIGOS = Set.of("flordeexemplo", "ateliepetala", "hortodovale");
    private static final int TODOS = 300;

    private final Lojas lojas;
    private final Acessos acessos;
    private final Dominios dominios;
    private final Midias midias;
    private final Produtos produtos;
    private final ProdutosDaLoja catalogo;
    private final Clubes clubes;
    private final PedidosDeExemplo pedidos;
    private final PasswordEncoder codificador;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transacao;
    private final JsonMapper json;
    private final String senha;

    CargaDemo(Lojas lojas, Acessos acessos, Dominios dominios, Midias midias, Produtos produtos,
            ProdutosDaLoja catalogo, Clubes clubes, PedidosDeExemplo pedidos, PasswordEncoder codificador,
            JdbcTemplate jdbc, TransactionTemplate transacao, JsonMapper json, @Value("${app.demo-senha}") String senha) {
        this.lojas = lojas;
        this.acessos = acessos;
        this.dominios = dominios;
        this.midias = midias;
        this.produtos = produtos;
        this.catalogo = catalogo;
        this.clubes = clubes;
        this.pedidos = pedidos;
        this.codificador = codificador;
        this.jdbc = jdbc;
        this.transacao = transacao;
        this.json = json;
        this.senha = senha;
    }

    @Override
    public void run(ApplicationArguments argumentos) {
        Map<String, Long> existentes = lojas.todas().stream()
                .collect(Collectors.toMap(LojaDados::slug, LojaDados::id));
        List<HortoDeExemplo> hortos = ler();
        List<HortoDeExemplo> novos = hortos.stream().filter(h -> !existentes.containsKey(h.slug())).toList();
        List<HortoDeExemplo> antigos = hortos.stream()
                .filter(h -> ANTIGOS.contains(h.slug()) && existentes.containsKey(h.slug()))
                .filter(h -> recemConvertida(existentes.get(h.slug()))).toList();
        if (!novos.isEmpty()) {
            conferirSenha();
        }
        // Cada horto entra inteiro ou não entra: se um falhar, a próxima partida continua dele.
        novos.forEach(horto -> transacao.executeWithoutResult(status -> criar(horto)));
        antigos.forEach(horto -> transacao.executeWithoutResult(
                status -> vestir(existentes.get(horto.slug()), horto)));
        if (!novos.isEmpty() || !antigos.isEmpty()) {
            log.info("Demonstração: {} hortos criados e {} com o estilo novo.", novos.size(), antigos.size());
        }
    }

    /**
     * A migration deixou a cor de abertura igual à do texto. A assinatura nunca salva confirma que a carga ainda
     * não passou, mesmo que alguém escolha essas duas cores iguais depois.
     */
    private boolean recemConvertida(long lojaId) {
        Cores cores = lojas.visual(lojaId).cores();
        return cores.abertura().equals(cores.texto()) && clubes.painel(lojaId).versao() == 0;
    }

    private void conferirSenha() {
        int bytes = senha.getBytes(StandardCharsets.UTF_8).length;
        if (bytes < 10 || bytes > 72) {
            throw new IllegalStateException("DEMO_SENHA precisa ter de 10 a 72 bytes.");
        }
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
        porVisual(id, visual);
        clubes.salvar(id, horto.clube());
        if (horto.dominio() != null) {
            dominios.definir(id, horto.dominio());
        }

        Map<String, Long> ids = new HashMap<>();
        // O catálogo mostra o mais novo primeiro, e o arquivo está na ordem da tela.
        for (HortoDeExemplo.Produto produto : horto.produtos().reversed()) {
            ids.put(produto.nome(), criar(id, produto));
        }
        for (HortoDeExemplo.Pedido pedido : horto.pedidos()) {
            Map<Long, Integer> quantidades = new LinkedHashMap<>();
            pedido.itens().forEach(item -> quantidades.put(ids.get(item.produto()), item.quantidade()));
            pedidos.gravar(id, pedido.numero(), pedido.status(), pedido.periodo(), pedido.modalidade(),
                    pedido.criadoHaDias(), pedido.dataEmDias(), quantidades,
                    pedido.clube() == null ? null : pedido.clube().tamanho(),
                    pedido.clube() == null ? null : pedido.clube().ritmo());
        }
    }

    /** Produtos e pedidos que já estavam na loja continuam como estão. */
    private void vestir(long id, HortoDeExemplo horto) {
        porVisual(id, horto.visual());
        clubes.salvar(id, horto.clube());
        Set<String> nomes = catalogo.catalogo(id, TODOS).stream()
                .map(produto -> produto.nome().toLowerCase(Locale.ROOT)).collect(Collectors.toSet());
        for (HortoDeExemplo.Produto produto : horto.produtos().reversed()) {
            if (!nomes.contains(produto.nome().toLowerCase(Locale.ROOT))) {
                criar(id, produto);
            }
        }
    }

    private void porVisual(long id, HortoDeExemplo.Aparencia visual) {
        VisualDados atual = lojas.visual(id);
        Modelo modelo = visual.modelo();
        lojas.alterarVisual(id, new Visual(modelo, visual.cores(), modelo.letraPadrao(), modelo.cantosPadrao(),
                foto(id, TipoMidia.CAPA, visual.capa()), atual.logoId(), modelo.frasePadrao(), modelo.apoioPadrao(),
                visual.sobre()), atual.versao());
    }

    private long criar(long lojaId, HortoDeExemplo.Produto produto) {
        return produtos.criar(lojaId, new ProdutoEntrada(produto.nome(), produto.categoria(),
                produto.precoCentavos(), produto.descricao(), null, null,
                foto(lojaId, TipoMidia.PRODUTO, produto.foto()), produto.ocasioes(), produto.luz(), produto.cor(),
                null)).id();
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
        try {
            return midias.receber(lojaId, tipo, FotoDoPacote.abrir(nome));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
