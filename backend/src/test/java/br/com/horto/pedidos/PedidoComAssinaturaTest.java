package br.com.horto.pedidos;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;

class PedidoComAssinaturaTest extends BaseApi {

    private static final String PUBLICO = "/api/publico/pedidos";
    private static final String PAINEL = "/api/painel/pedidos";

    private Horto horto;
    private Navegador painel;
    private Navegador site;
    private long peonias;
    private String primeira;

    @BeforeEach
    void preparar() throws Exception {
        horto = criarHorto(admin());
        painel = painel(horto);
        painel.put("/api/painel/clube", clube(0)).andExpect(status().isOk());
        peonias = ler(painel.post("/api/painel/produtos", novoProduto("Peônias", 21900))).at("/id").asLong();
        site = em(horto.host());
        primeira = ler(site.get("/api/publico/loja")).at("/datas/primeira").asString();
    }

    @Test
    void soAssinaturaOuComProdutos() throws Exception {
        site.post(PUBLICO, soAssinatura()).andExpect(status().isCreated())
                .andExpect(jsonPath("$.itens", hasSize(0)))
                .andExpect(jsonPath("$.totalCentavos").value(42840))
                .andExpect(jsonPath("$.clube.tamanho").value("M"))
                .andExpect(jsonPath("$.clube.ritmo").value("SEMANAL"))
                .andExpect(jsonPath("$.clube.nome").value("Média"))
                .andExpect(jsonPath("$.clube.centavos").value(42840));
        site.post(PUBLICO, comProduto()).andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalCentavos").value(86640))
                .andExpect(jsonPath("$.periodo").value("TARDE"));
        site.post(PUBLICO, semAssinatura()).andExpect(status().isCreated());

        painel.get(PAINEL).andExpect(jsonPath("$.pedidos", hasSize(3)))
                .andExpect(jsonPath("$.pedidos[0].clube").isEmpty())
                .andExpect(jsonPath("$.pedidos[2].clube.centavos").value(42840));
        painel.get(PAINEL + "?assinatura=true").andExpect(jsonPath("$.pedidos[*].numero", contains(2, 1)))
                .andExpect(jsonPath("$.resumo.recebidos").value(2));
        painel.get(PAINEL + "?assinatura=true&antesDe=2").andExpect(jsonPath("$.pedidos[*].numero", contains(1)));
    }

    @Test
    void semNadaOuIncompletaMarcaOCampo() throws Exception {
        Map<String, Object> nada = soAssinatura();
        nada.put("clube", null);
        invalido(nada, "itens", "Escolha um produto ou uma assinatura.");
        nada.remove("clube");
        invalido(nada, "itens", "Escolha um produto ou uma assinatura.");
        invalido(com("tamanho", null), "clube.tamanho", "Escolha o tamanho.");
        invalido(com("ritmo", null), "clube.ritmo", "Escolha de quanto em quanto tempo.");
        for (Object visto : new Object[] {null, -1, 800_001}) {
            invalido(com("vistoCentavos", visto), "clube.vistoCentavos", "Atualize a página.");
        }
        site.post(PUBLICO, com("ritmo", "ANUAL")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("REQUISICAO_INVALIDA"));
    }

    @Test
    void repetirAChaveDevolveOMesmoPedidoComTudoMudado() throws Exception {
        Map<String, Object> pedido = comProduto();
        JsonNode primeiro = ler(site.post(PUBLICO, pedido).andExpect(status().isCreated()));
        mudarClube(c -> {
            c.put("ativo", false);
            c.put("tamanhos", List.of(tamanho("M", "Outro nome", null, 100)));
        });
        painel.delete("/api/painel/produtos/" + peonias).andExpect(status().isNoContent());
        assertThat(ler(site.post(PUBLICO, pedido).andExpect(status().isOk()))).isEqualTo(primeiro);
        painel.get(PAINEL).andExpect(jsonPath("$.pedidos", hasSize(1)))
                .andExpect(jsonPath("$.pedidos[0].clube.nome").value("Média"));
    }

    @Test
    void prioridadeEDadosCompletosQuandoTudoMuda() throws Exception {
        mudarClube(c -> c.put("tamanhos", List.of(tamanho("M", "Média nova", null, 12500))));
        Map<String, Object> pedido = comProduto();
        pedido.put("dataDesejada", "2020-01-01");
        pedido.put("totalVistoCentavos", 1);
        // Preço, assinatura e data: vence o preço, mas vem tudo.
        conflito(pedido, "PRECO_MUDOU")
                .andExpect(jsonPath("$.dados.itens[0].precoCentavos").value(21900))
                .andExpect(jsonPath("$.dados.totalCentavos").value(43800 + 45000))
                .andExpect(jsonPath("$.dados.clubeEscolhido.situacao").value("OK"))
                .andExpect(jsonPath("$.dados.clubeEscolhido.centavos").value(45000))
                .andExpect(jsonPath("$.dados.clube.tamanhos[0].precoCentavos").value(12500))
                .andExpect(jsonPath("$.dados.clube.descontoSemanal").value(10))
                .andExpect(jsonPath("$.dados.datas.primeira").value(primeira));
        pedido.put("totalVistoCentavos", 86640);
        conflito(pedido, "ASSINATURA_MUDOU").andExpect(jsonPath("$.mensagem")
                .value("A assinatura mudou. Confira o novo valor."));
        assinatura(pedido).put("vistoCentavos", 45000);
        pedido.put("totalVistoCentavos", 88800);
        conflito(pedido, "DATA_INVALIDA").andExpect(jsonPath("$.dados.clubeEscolhido.situacao").value("OK"));
        pedido.put("dataDesejada", primeira);
        // Só o nome mudou desde que a pessoa viu: não é conflito, e vale o nome atual.
        site.post(PUBLICO, pedido).andExpect(status().isCreated())
                .andExpect(jsonPath("$.clube.nome").value("Média nova"));
    }

    @Test
    void desligadaOuSemOTamanhoFicaIndisponivel() throws Exception {
        mudarClube(c -> c.put("tamanhos", List.of(tamanho("P", "Pequena", null, 7900))));
        conflito(comProduto(), "ASSINATURA_MUDOU")
                .andExpect(jsonPath("$.dados.clubeEscolhido.situacao").value("INDISPONIVEL"))
                .andExpect(jsonPath("$.dados.clubeEscolhido.centavos").isEmpty())
                .andExpect(jsonPath("$.dados.totalCentavos").value(43800))
                .andExpect(jsonPath("$.dados.clube.tamanhos[*].tamanho", contains("P")));
        mudarClube(c -> c.put("ativo", false));
        conflito(soAssinatura(), "ASSINATURA_MUDOU").andExpect(jsonPath("$.dados.clube").isEmpty())
                .andExpect(jsonPath("$.dados.itens", hasSize(0)));
        Map<String, Object> semClube = semAssinatura();
        semClube.put("totalVistoCentavos", 1);
        conflito(semClube, "PRECO_MUDOU").andExpect(jsonPath("$.dados.clubeEscolhido").isEmpty());
        // Produto em falta continua na frente da assinatura.
        painel.put("/api/painel/produtos/" + peonias + "/venda", Map.of("aVenda", false)).andExpect(status().isOk());
        conflito(comProduto(), "ITEM_EM_FALTA")
                .andExpect(jsonPath("$.dados.clubeEscolhido.situacao").value("INDISPONIVEL"));
    }

    private void mudarClube(Consumer<Map<String, Object>> mudanca) throws Exception {
        Map<String, Object> novo = clube(ler(painel.get("/api/painel/clube")).at("/versao").asInt());
        mudanca.accept(novo);
        painel.put("/api/painel/clube", novo).andExpect(status().isOk());
    }

    private ResultActions conflito(Map<String, Object> pedido, String codigo) throws Exception {
        ResultActions resposta = site.post(PUBLICO, pedido).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value(codigo));
        assertThat(jdbc.queryForObject("select count(*) from pedido where loja_id = ?", Long.class, horto.id()))
                .isZero();
        return resposta;
    }

    private void invalido(Map<String, Object> pedido, String campo, String mensagem) throws Exception {
        site.post(PUBLICO, pedido).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACAO"))
                .andExpect(jsonPath("$.campos['" + campo + "']").value(mensagem));
    }

    private Map<String, Object> com(String campo, Object valor) {
        Map<String, Object> pedido = soAssinatura();
        assinatura(pedido).put(campo, valor);
        return pedido;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> assinatura(Map<String, Object> pedido) {
        return (Map<String, Object>) pedido.get("clube");
    }

    private Map<String, Object> soAssinatura() {
        return pedido(List.of(), true, 42840);
    }

    private Map<String, Object> comProduto() {
        return pedido(List.of(Map.of("produtoId", peonias, "quantidade", 2)), true, 86640);
    }

    private Map<String, Object> semAssinatura() {
        return pedido(List.of(Map.of("produtoId", peonias, "quantidade", 1)), false, 21900);
    }

    private Map<String, Object> pedido(List<Object> itens, boolean comClube, long total) {
        Map<String, Object> clube = new LinkedHashMap<>(
                Map.of("tamanho", "M", "ritmo", "SEMANAL", "vistoCentavos", 42840));
        Map<String, Object> pedido = new LinkedHashMap<>();
        pedido.put("chave", UUID.randomUUID());
        pedido.put("itens", itens);
        pedido.put("dataDesejada", primeira);
        pedido.put("periodo", "TARDE");
        pedido.put("modalidade", "ENTREGA");
        pedido.put("clube", comClube ? clube : null);
        pedido.put("totalVistoCentavos", total);
        return pedido;
    }
}
