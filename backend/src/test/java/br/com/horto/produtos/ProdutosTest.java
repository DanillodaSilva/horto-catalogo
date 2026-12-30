package br.com.horto.produtos;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import br.com.horto.comum.portas.UsoDeMidia;
import br.com.horto.midia.ImagensDeTeste;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;

class ProdutosTest extends BaseApi {

    private static final String ROTA = "/api/painel/produtos";

    @Autowired
    private List<UsoDeMidia> usos;

    private Navegador admin;
    private Horto horto;
    private Navegador painel;

    @BeforeEach
    void preparar() throws Exception {
        admin = admin();
        horto = criarHorto(admin);
        painel = painel(horto);
    }

    @Test
    void cadastraEditaDesligaEExclui() throws Exception {
        painel.get(ROTA).andExpect(status().isOk()).andExpect(jsonPath("$.limite").value(300))
                .andExpect(jsonPath("$.produtos", hasSize(0)));
        String foto = foto(painel);
        Map<String, Object> novo = produto("  Peônias com eucalipto ", 21900);
        novo.put("fotoId", foto);
        novo.put("descricao", "Linha 1\r\nLinha 2");
        novo.put("tamanho", "   ");
        JsonNode criado = ler(painel.post(ROTA, novo).andExpect(status().isCreated())
                .andExpect(jsonPath("$.nome").value("Peônias com eucalipto"))
                .andExpect(jsonPath("$.descricao").value("Linha 1\nLinha 2"))
                .andExpect(content().string(containsString("\"tamanho\":null")))
                .andExpect(jsonPath("$.fotoId").value(foto))
                .andExpect(jsonPath("$.emFalta").value(false))
                .andExpect(jsonPath("$.versao").value(0)));
        String rota = ROTA + "/" + criado.at("/id").asLong();
        long segundo = criar(painel, produto("Vaso", 1));
        JsonNode lista = ler(painel.get(ROTA).andExpect(jsonPath("$.produtos", hasSize(2)))
                .andExpect(jsonPath("$.produtos[0].id").value(segundo)));
        assertThat(lista.at("/produtos/1")).isEqualTo(criado);

        painel.put(rota + "/venda", Map.of("aVenda", false)).andExpect(status().isOk())
                .andExpect(jsonPath("$.emFalta").value(true)).andExpect(jsonPath("$.versao").value(1));
        em(horto.host()).get("/api/publico/loja").andExpect(jsonPath("$.produtos[1].emFalta").value(true));

        novo.put("precoCentavos", 999999);
        novo.put("versao", 0);
        painel.put(rota, novo).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("VERSAO_DESATUALIZADA"));
        novo.put("versao", 1);
        painel.put(rota, novo).andExpect(status().isOk()).andExpect(jsonPath("$.precoCentavos").value(999999))
                .andExpect(jsonPath("$.emFalta").value(true)).andExpect(jsonPath("$.versao").value(2));
        novo.remove("versao");
        painel.put(rota, novo).andExpect(status().isBadRequest()).andExpect(jsonPath("$.campos.versao").exists());

        assertThat(emUso(foto)).isTrue();
        painel.delete(rota).andExpect(status().isNoContent());
        painel.delete(rota).andExpect(status().isNotFound());
        novo.put("versao", 3);
        painel.put(rota, novo).andExpect(status().isNotFound());
        painel.put(rota + "/venda", Map.of("aVenda", true)).andExpect(status().isNotFound());
        painel.get(ROTA).andExpect(jsonPath("$.produtos", hasSize(1)));
        assertThat(emUso(foto)).isFalse();
    }

    @Test
    void entradasInvalidasMarcamOCampo() throws Exception {
        recusar("nome", "  ");
        recusar("nome", "a".repeat(61));
        recusar("nome", "a\nb");
        recusar("categoria", null);
        recusar("precoCentavos", null);
        recusar("precoCentavos", 0);
        recusar("precoCentavos", -1);
        recusar("precoCentavos", 1_000_000);
        recusar("descricao", "a".repeat(301));
        recusar("tamanho", "a".repeat(41));
        recusar("cuidados", "a".repeat(121));
        recusar("fotoId", "nao-existe");
        for (String marcacao : new String[] {"ocasioes", "luz"}) {
            recusar(marcacao, null);
            Map<String, Object> ausente = produto("Vaso", 100);
            ausente.remove(marcacao);
            painel.post(ROTA, ausente).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.campos." + marcacao).value("Atualize a página."));
        }
        recusar("ocasioes", List.of("AMOR", "AMOR"));
        recusar("luz", List.of("PLENO", "PLENO"));
        for (Map.Entry<String, Object> caso : Map.<String, Object>of("ocasioes", List.of("PLENO"), "luz",
                List.of("AMOR"), "cor", "PRETO").entrySet()) {
            Map<String, Object> produto = produto("Vaso", 100);
            produto.put(caso.getKey(), caso.getValue());
            painel.post(ROTA, produto).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.codigo").value("REQUISICAO_INVALIDA"));
        }
        for (Object categoria : new Object[] {"OUTRA", 0}) {
            Map<String, Object> produto = produto("Vaso", 100);
            produto.put("categoria", categoria);
            painel.post(ROTA, produto).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.codigo").value("REQUISICAO_INVALIDA"));
        }
        Map<String, Object> fracao = produto("Vaso", 100);
        fracao.put("precoCentavos", 89.9);
        painel.post(ROTA, fracao).andExpect(status().isBadRequest());
        painel.get(ROTA).andExpect(jsonPath("$.produtos", hasSize(0)));
        Map<String, Object> limites = produto("a".repeat(60), 999999);
        limites.put("descricao", "ã".repeat(300));
        limites.put("tamanho", "a".repeat(40));
        limites.put("cuidados", "a".repeat(120));
        painel.post(ROTA, limites).andExpect(status().isCreated());
    }

    @Test
    void marcacoesVoltamNaOrdemEChegamAoSite() throws Exception {
        painel.get(ROTA).andExpect(jsonPath("$.campoExtra").value("OCASIOES"));
        Map<String, Object> novo = produto("Marcado", 100);
        novo.put("ocasioes", List.of("CASA", "AMOR", "DESCULPA", "MAE", "ANIVERSARIO"));
        novo.put("luz", List.of("PLENO", "SOMBRA"));
        novo.put("cor", "AZUL");
        long id = criar(painel, novo);
        for (ResultActions lista : List.of(painel.get(ROTA), em(horto.host()).get("/api/publico/loja"))) {
            lista.andExpect(jsonPath("$.produtos[0].ocasioes",
                            contains("AMOR", "MAE", "ANIVERSARIO", "DESCULPA", "CASA")))
                    .andExpect(jsonPath("$.produtos[0].luz", contains("SOMBRA", "PLENO")))
                    .andExpect(jsonPath("$.produtos[0].cor").value("AZUL"));
        }
        // Trocar de estilo não apaga nada; só muda a marcação que o formulário mostra.
        admin.put("/api/admin/hortos/" + horto.id() + "/visual", visual(0)).andExpect(status().isOk());
        painel.get(ROTA).andExpect(jsonPath("$.campoExtra").value("COR"))
                .andExpect(jsonPath("$.produtos[0].ocasioes", hasSize(5)));

        Map<String, Object> vazio = produto("Sem marca", 100);
        vazio.put("versao", 0);
        painel.put(ROTA + "/" + id, vazio).andExpect(status().isOk())
                .andExpect(jsonPath("$.ocasioes", hasSize(0))).andExpect(jsonPath("$.luz", hasSize(0)));
        String site = em(horto.host()).get("/api/publico/loja").andReturn().getResponse().getContentAsString();
        assertThat(site).contains("\"ocasioes\":[],\"luz\":[],\"cor\":null");
    }

    @Test
    void fotoDeOutroTipoOuDeOutroHortoERecusada() throws Exception {
        Navegador vizinho = painel(criarHorto(admin));
        String capa = ler(admin.enviarFoto("/api/admin/hortos/" + horto.id() + "/midia?tipo=CAPA",
                ImagensDeTeste.jpeg(200, 200)).andExpect(status().isCreated())).at("/id").asString();
        recusar("fotoId", foto(vizinho));
        recusar("fotoId", capa);
    }

    @Test
    void hortoNaoAlcancaProdutoDoVizinho() throws Exception {
        Horto outro = criarHorto(admin);
        Navegador vizinho = painel(outro);
        String foto = foto(painel);
        Map<String, Object> produto = produto("Só do primeiro", 5000);
        produto.put("fotoId", foto);
        String rota = ROTA + "/" + criar(painel, produto);
        produto.put("versao", 0);
        produto.put("fotoId", null);

        vizinho.put(rota, produto).andExpect(status().isNotFound());
        vizinho.put(rota + "/venda", Map.of("aVenda", false)).andExpect(status().isNotFound());
        vizinho.delete(rota).andExpect(status().isNotFound());
        vizinho.get("/midia/" + foto + "/grande").andExpect(status().isNotFound());
        em(outro.host()).get("/midia/" + foto + "/grande").andExpect(status().isNotFound());
        em(horto.host()).get("/midia/" + foto + "/grande").andExpect(status().isOk());
        vizinho.get(ROTA).andExpect(jsonPath("$.produtos", hasSize(0)));
        em(outro.host()).get("/api/publico/loja").andExpect(jsonPath("$.produtos", hasSize(0)))
                .andExpect(content().string(not(containsString("Só do primeiro"))));
        vizinho.get("/api/painel/link").andExpect(jsonPath("$.nome").value("Horto " + outro.slug()))
                .andExpect(jsonPath("$.fotos", hasSize(0)));
        painel.get("/api/painel/link").andExpect(jsonPath("$.nome").value("Horto " + horto.slug()))
                .andExpect(jsonPath("$.fotos", contains(foto)));
        painel.get(ROTA).andExpect(jsonPath("$.produtos[0].versao").value(0))
                .andExpect(jsonPath("$.produtos[0].emFalta").value(false));

        for (String caminho : new String[] {ROTA, "/api/painel/pedidos", "/api/painel/pedidos/agenda",
                "/api/painel/atendimento", "/api/painel/clube"}) {
            visitante("painel.localhost").get(caminho).andExpect(status().isUnauthorized());
            admin.get(caminho).andExpect(status().isNotFound());
            em(horto.host()).get(caminho).andExpect(status().isNotFound());
        }
        painel.get("/api/publico/loja").andExpect(status().isNotFound());
    }

    @Test
    void administracaoContaEMostraOsProdutos() throws Exception {
        long id = criar(painel, produto("Vaso", 100));
        painel.delete(ROTA + "/" + criar(painel, produto("Excluído", 100)));
        admin.get("/api/admin/hortos/" + horto.id()).andExpect(jsonPath("$.produtosPrevia", hasSize(1)))
                .andExpect(jsonPath("$.produtosPrevia[0].id").value(id));
        admin.get("/api/admin/hortos").andExpect(
                jsonPath("$.hortos[?(@.id == " + horto.id() + ")].produtos", contains(1)));
        em(horto.host()).get("/sitemap.xml").andExpect(content().string(containsString("/p/" + id)));
    }

    @Test
    void limiteDe300ValeMesmoComCadastrosAoMesmoTempo() throws Exception {
        jdbc.batchUpdate("insert into produto (loja_id, nome, categoria, preco_centavos, criado_em) "
                + "values (?, 'Vaso', 'VASOS', 100, utc_timestamp(6))",
                IntStream.range(0, 298).mapToObj(i -> new Object[] {horto.id()}).toList());
        CountDownLatch largada = new CountDownLatch(1);
        try (ExecutorService linhas = Executors.newFixedThreadPool(5)) {
            List<Future<Integer>> envios = IntStream.range(0, 5).mapToObj(i -> linhas.submit((Callable<Integer>) () -> {
                Navegador copia = painel.copiarPara("painel.localhost");
                largada.await();
                return copia.post(ROTA, produto("Corrida", 100)).andReturn().getResponse().getStatus();
            })).toList();
            largada.countDown();
            int[] criados = new int[2];
            for (Future<Integer> envio : envios) {
                int resposta = envio.get();
                assertThat(resposta).isIn(201, 409);
                criados[resposta == 201 ? 0 : 1]++;
            }
            assertThat(criados).containsExactly(2, 3);
        }
        painel.post(ROTA, produto("Mais um", 100)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("LIMITE_PRODUTOS"));
        long id = ler(painel.get(ROTA).andExpect(jsonPath("$.produtos", hasSize(300)))).at("/produtos/0/id").asLong();
        painel.delete(ROTA + "/" + id).andExpect(status().isNoContent());
        painel.post(ROTA, produto("Coube", 100)).andExpect(status().isCreated());
    }

    private void recusar(String campo, Object valor) throws Exception {
        Map<String, Object> produto = produto("Vaso", 100);
        produto.put(campo, valor);
        painel.post(ROTA, produto).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACAO"))
                .andExpect(jsonPath("$.campos." + campo).isNotEmpty());
    }

    private boolean emUso(String foto) {
        return usos.stream().anyMatch(uso -> uso.emUso(List.of(foto)).contains(foto));
    }

    private String foto(Navegador quem) throws Exception {
        return ler(quem.enviarFoto("/api/painel/midia", ImagensDeTeste.jpeg(200, 100))
                .andExpect(status().isCreated())).at("/id").asString();
    }

    private long criar(Navegador quem, Map<String, Object> produto) throws Exception {
        ResultActions resposta = quem.post(ROTA, produto).andExpect(status().isCreated());
        return ler(resposta).at("/id").asLong();
    }

    private static Map<String, Object> produto(String nome, long preco) {
        Map<String, Object> produto = novoProduto(nome, preco);
        produto.put("categoria", "VASOS");
        produto.put("cor", null);
        for (String vazio : new String[] {"descricao", "tamanho", "cuidados", "fotoId"}) {
            produto.put(vazio, null);
        }
        return produto;
    }
}
