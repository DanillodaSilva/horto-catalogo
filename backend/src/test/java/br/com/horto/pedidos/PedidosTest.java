package br.com.horto.pedidos;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import br.com.horto.comum.tempo.Relogio;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.IntFunction;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;

@ExtendWith(OutputCaptureExtension.class)
class PedidosTest extends BaseApi {

    private static final String PUBLICO = "/api/publico/pedidos";
    private static final String PAINEL = "/api/painel/pedidos";
    private static final String ATENDIMENTO = "/api/painel/atendimento";

    @Autowired
    private Relogio relogio;

    private Navegador admin;
    private Horto horto;
    private Navegador painel;
    private Navegador site;
    private long peonias;
    private long vaso;
    private LocalDate primeira;

    @BeforeEach
    void preparar() throws Exception {
        admin = admin();
        horto = criarHorto(admin);
        painel = painel(horto);
        site = em(horto.host());
        peonias = produto(painel, "Peônias com eucalipto", 21900);
        vaso = produto(painel, "Vaso de barro", 3990);
        primeira = LocalDate.parse(ler(site.get("/api/publico/loja")).at("/datas/primeira").asString());
    }

    @Test
    void lojaPublicaTrazTudoNoFormatoDoContrato() throws Exception {
        String corpo = site.get("/api/publico/loja").andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.nome").value("Horto " + horto.slug()))
                .andExpect(jsonPath("$.whatsapp").value("5500900000001"))
                .andExpect(jsonPath("$.endereco").value("http://" + horto.host() + ":5181"))
                .andExpect(jsonPath("$.visual.cores.fundo").value("#faf5e6"))
                .andExpect(jsonPath("$.datas.primeiras", hasSize(5)))
                .andExpect(jsonPath("$.datas.diasSemana", contains("SEG", "TER", "QUA", "QUI", "SEX", "SAB")))
                .andExpect(jsonPath("$.datas.ultima").value(relogio.hoje().plusDays(60).toString()))
                .andExpect(jsonPath("$.produtos[0].id").value(vaso))
                .andReturn().getResponse().getContentAsString();
        assertThat(corpo).contains("\"logoId\":null", "\"fotoId\":null", "\"clube\":null")
                .doesNotContain(horto.email(), "\"versao\"", "criadoEm");
    }

    @Test
    void totalDoExemploENumeroDaLoja() throws Exception {
        site.post(PUBLICO, exemplo()).andExpect(status().isCreated())
                .andExpect(jsonPath("$.numero").value(1))
                .andExpect(jsonPath("$.totalCentavos").value(47790))
                .andExpect(jsonPath("$.itens[0].nome").value("Peônias com eucalipto"))
                .andExpect(jsonPath("$.itens[0].subtotalCentavos").value(43800))
                .andExpect(jsonPath("$.itens[1].precoCentavos").value(3990))
                .andExpect(jsonPath("$.dataDesejada").value(primeira.toString()))
                .andExpect(jsonPath("$.periodo").value("MANHA"))
                .andExpect(jsonPath("$.modalidade").value("ENTREGA"))
                .andExpect(content().string(containsString("\"clube\":null")));
        site.post(PUBLICO, exemplo()).andExpect(jsonPath("$.numero").value(2));
        painel.get(PAINEL).andExpect(jsonPath("$.pedidos[0].numero").value(2))
                .andExpect(jsonPath("$.pedidos[1].itens[0].nome").value("Peônias com eucalipto"))
                .andExpect(jsonPath("$.pedidos[1].itens[1].quantidade").value(1));
    }

    @Test
    void precoDiferenteDoVistoNaoGrava() throws Exception {
        conflito(com("totalVistoCentavos", 47789), "PRECO_MUDOU")
                .andExpect(jsonPath("$.dados.totalCentavos").value(47790))
                .andExpect(jsonPath("$.dados.itens[0].situacao").value("OK"))
                .andExpect(jsonPath("$.dados.itens[0].precoCentavos").value(21900))
                .andExpect(jsonPath("$.dados.datas.primeira").value(primeira.toString()));
        // O número não foi gasto.
        site.post(PUBLICO, exemplo()).andExpect(jsonPath("$.numero").value(1));
    }

    @Test
    void itemQueNaoPodeSerVendidoERecusado() throws Exception {
        long excluido = produto(painel, "Excluído", 100);
        painel.delete("/api/painel/produtos/" + excluido).andExpect(status().isNoContent());
        long doVizinho = produto(painel(criarHorto(admin)), "Vizinho", 100);
        for (long id : new long[] {excluido, doVizinho, Long.MAX_VALUE}) {
            conflito(com("itens", itens(peonias, 2, id, 1)), "ITEM_EM_FALTA")
                    .andExpect(jsonPath("$.dados.itens[1].situacao").value("INDISPONIVEL"))
                    .andExpect(jsonPath("$.dados.itens[1].precoCentavos").isEmpty())
                    .andExpect(jsonPath("$.dados.totalCentavos").value(43800))
                    .andExpect(content().string(not(containsString("Vizinho"))));
        }
        painel.put("/api/painel/produtos/" + vaso + "/venda", Map.of("aVenda", false)).andExpect(status().isOk());
        // Tudo mudou de uma vez: vem um código só, com a situação completa.
        atendimento(Map.of("fazEntrega", false)).andExpect(status().isOk());
        Map<String, Object> pedido = com("totalVistoCentavos", 1);
        pedido.put("dataDesejada", relogio.hoje().minusDays(1));
        conflito(pedido, "ITEM_EM_FALTA")
                .andExpect(jsonPath("$.dados.itens[1].situacao").value("EM_FALTA"))
                .andExpect(jsonPath("$.dados.fazEntrega").value(false));
        pedido.put("itens", itens(peonias, 1));
        conflito(pedido, "MODALIDADE_INDISPONIVEL");
        pedido.put("modalidade", "RETIRADA");
        conflito(pedido, "PRECO_MUDOU");
        pedido.put("totalVistoCentavos", 21900);
        conflito(pedido, "DATA_INVALIDA").andExpect(jsonPath("$.dados.datas.primeiras", hasSize(5)));
        pedido.put("dataDesejada", primeira);
        site.post(PUBLICO, pedido).andExpect(status().isCreated());
    }

    @Test
    void dataForaDoQueALojaAtendeERecusada() throws Exception {
        LocalDate domingo = primeira;
        while (domingo.getDayOfWeek().getValue() != 7) {
            domingo = domingo.plusDays(1);
        }
        for (LocalDate data : List.of(primeira.minusDays(1), domingo, relogio.hoje().plusDays(61),
                LocalDate.of(9999, 12, 31))) {
            conflito(com("dataDesejada", data), "DATA_INVALIDA");
        }
    }

    @Test
    void formatoErradoMarcaOCampo() throws Exception {
        invalido("itens", List.of(), "itens");
        invalido("itens", null, "itens");
        invalido("itens", IntStream.rangeClosed(1, 21).mapToObj(i -> Map.of("produtoId", i, "quantidade", 1))
                .toList(), "itens");
        invalido("itens", itens(vaso, 1, vaso, 2), "itens");
        invalido("itens", itens(vaso, 0), "itens[0].quantidade");
        invalido("itens", itens(peonias, 1, vaso, 21), "itens[1].quantidade");
        invalido("itens", List.of(Map.of("quantidade", 1)), "itens[0].produtoId");
        invalido("chave", "123", "chave");
        invalido("chave", null, "chave");
        invalido("dataDesejada", null, "dataDesejada");
        invalido("modalidade", null, "modalidade");
        invalido("periodo", null, "periodo");
        invalido("totalVistoCentavos", null, "totalVistoCentavos");
        for (Object[] caso : new Object[][] {{"dataDesejada", "2027-02-30"}, {"modalidade", "CORREIO"},
                {"periodo", "NOITE"}, {"periodo", 0}}) {
            site.post(PUBLICO, com((String) caso[0], caso[1])).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.codigo").value("REQUISICAO_INVALIDA"));
        }
        assertThat(gravados()).isZero();
    }

    @Test
    void vinteProdutosDeVinteUnidadesCabem() throws Exception {
        List<Map<String, Object>> itens = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            itens.add(Map.of("produtoId", produto(painel, "Vaso " + i, 999999), "quantidade", 20));
        }
        Map<String, Object> pedido = com("itens", itens);
        pedido.put("totalVistoCentavos", 399_999_600);
        site.post(PUBLICO, pedido).andExpect(status().isCreated())
                .andExpect(jsonPath("$.itens", hasSize(20)))
                .andExpect(jsonPath("$.itens[19].nome").value("Vaso 19"))
                .andExpect(jsonPath("$.totalCentavos").value(399_999_600));
    }

    @Test
    void mesmaChaveAoMesmoTempoViraUmPedidoSo() throws Exception {
        Map<String, Object> pedido = exemplo();
        List<ResultActions> respostas = aoMesmoTempo(10, i -> pedido);
        int novos = 0;
        for (ResultActions resposta : respostas) {
            int codigo = resposta.andReturn().getResponse().getStatus();
            assertThat(codigo).isIn(200, 201);
            novos += codigo == 201 ? 1 : 0;
            resposta.andExpect(jsonPath("$.numero").value(1)).andExpect(jsonPath("$.totalCentavos").value(47790));
        }
        assertThat(novos).isEqualTo(1);
        assertThat(gravados()).isEqualTo(1);
        site.post(PUBLICO, exemplo()).andExpect(jsonPath("$.numero").value(2));
    }

    @Test
    void pedidosAoMesmoTempoGanhamNumerosDiferentes() throws Exception {
        List<Integer> numeros = new ArrayList<>();
        for (ResultActions resposta : aoMesmoTempo(10, i -> exemplo())) {
            numeros.add(ler(resposta.andExpect(status().isCreated())).at("/numero").asInt());
        }
        assertThat(numeros).containsExactlyInAnyOrder(1, 2, 3, 4, 5, 6, 7, 8, 9, 10);
        assertThat(jdbc.queryForObject("select proximo_pedido from loja where id = ?", Integer.class, horto.id()))
                .isEqualTo(11);
    }

    @Test
    void pedidoGuardaNomeEPrecoERepeteSemRevalidar() throws Exception {
        Map<String, Object> pedido = exemplo();
        site.post(PUBLICO, pedido).andExpect(status().isCreated());
        painel.put("/api/painel/produtos/" + peonias, comVersao(novoProduto("Outro nome", 1), 0)).andExpect(status().isOk());
        painel.delete("/api/painel/produtos/" + vaso).andExpect(status().isNoContent());

        pedido.put("chave", pedido.get("chave").toString().toUpperCase());
        site.post(PUBLICO, pedido).andExpect(status().isOk()).andExpect(jsonPath("$.numero").value(1))
                .andExpect(jsonPath("$.totalCentavos").value(47790));
        painel.get(PAINEL).andExpect(jsonPath("$.pedidos[0].itens[0].nome").value("Peônias com eucalipto"))
                .andExpect(jsonPath("$.pedidos[0].itens[0].precoCentavos").value(21900))
                .andExpect(jsonPath("$.pedidos[0].itens[1].nome").value("Vaso de barro"))
                .andExpect(jsonPath("$.pedidos[0].totalCentavos").value(47790));
    }

    @Test
    void lojaPausadaNaoVendeNemComEnderecoAindaEmCache() throws Exception {
        site.get("/api/publico/loja").andExpect(status().isOk());
        // Direto no banco, o cache de endereços não fica sabendo.
        jdbc.update("update loja set status = 'PAUSADA' where id = ?", horto.id());
        site.post(PUBLICO, exemplo()).andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.codigo").value("LOJA_INDISPONIVEL"))
                .andExpect(header().exists("Retry-After"));
        site.get("/api/publico/loja").andExpect(status().isServiceUnavailable())
                .andExpect(content().string(not(containsString(horto.slug()))));
        assertThat(gravados()).isZero();

        String rota = "/api/admin/hortos/" + horto.id() + "/status";
        admin.put(rota, Map.of("status", "PAUSADA")).andExpect(status().isOk());
        site.post(PUBLICO, exemplo()).andExpect(status().isServiceUnavailable());
        painel.get(PAINEL).andExpect(status().isForbidden()).andExpect(jsonPath("$.codigo").value("LOJA_SUSPENSA"));
        admin.put(rota, Map.of("status", "ATIVA")).andExpect(status().isOk());
        site.post(PUBLICO, exemplo()).andExpect(status().isCreated());
    }

    @Test
    void limitePorIpECorpoGrande() throws Exception {
        for (int i = 0; i < 20; i++) {
            site.post(PUBLICO, com("totalVistoCentavos", 1)).andExpect(status().isConflict());
        }
        site.post(PUBLICO, exemplo()).andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.codigo").value("LIMITE_PEDIDOS"))
                .andExpect(header().string("Retry-After", "600"));
        em(horto.host()).post(PUBLICO, exemplo()).andExpect(status().isCreated());
        em(horto.host()).post(PUBLICO, com("extra", "a".repeat(33 * 1024)))
                .andExpect(status().isContentTooLarge()).andExpect(jsonPath("$.codigo").value("CORPO_GRANDE"));
    }

    @Test
    void cartaoTelefoneEIpNaoFicamEmLugarNenhum(CapturedOutput saida) throws Exception {
        String cartao = "CARTAO-" + UUID.randomUUID();
        String telefone = "5500977776666";
        String ip = "203.0.113.77";
        site.comIp(ip);
        for (String campo : List.of("cartao", "nome", "telefone", "endereco")) {
            String valor = campo.equals("telefone") ? telefone : cartao;
            recusadoSemCitar(com(campo, valor), campo, valor);
        }
        // Também dentro do item e da assinatura.
        recusadoSemCitar(com("itens", List.of(Map.of("produtoId", peonias, "quantidade", 1, "recado", cartao))),
                "recado", cartao);
        recusadoSemCitar(com("clube", Map.of("tamanho", "M", "ritmo", "MENSAL", "vistoCentavos", 1, "fone",
                telefone)), "fone", telefone);
        assertThat(gravados()).isZero();
        site.post(PUBLICO, exemplo()).andExpect(status().isCreated());
        site.post(PUBLICO, "{\"cartao\":\"" + cartao + "\", quebrado " + telefone).andExpect(status().isBadRequest());
        site.post(PUBLICO + "?t=" + telefone, com("modalidade", cartao)).andExpect(status().isBadRequest())
                .andExpect(content().string(not(containsString(cartao))));

        List<Map<String, Object>> colunas = jdbc.queryForList("select table_name as t, column_name as c "
                + "from information_schema.columns where table_schema = database()");
        assertThat(colunas).hasSizeGreaterThan(60);
        for (Map<String, Object> coluna : colunas) {
            for (String procurado : List.of(cartao, telefone, ip)) {
                assertThat(jdbc.queryForObject("select count(*) from `" + coluna.get("t") + "` where instr(cast(`"
                        + coluna.get("c") + "` as binary), cast(? as binary)) > 0", Long.class, procurado))
                        .as("%s em %s", procurado, coluna).isZero();
            }
        }
        assertThat(saida.getAll()).doesNotContain(cartao, telefone, ip);
    }

    private void recusadoSemCitar(Map<String, Object> pedido, String campo, String valor) throws Exception {
        site.post(PUBLICO, pedido).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("REQUISICAO_INVALIDA"))
                .andExpect(jsonPath("$.campos").isEmpty())
                .andExpect(content().string(not(containsString(valor))))
                .andExpect(content().string(not(containsString(campo + "\""))));
    }

    @Test
    void painelFiltraSomaEPagina() throws Exception {
        painel.get(PAINEL).andExpect(jsonPath("$.existePedido").value(false))
                .andExpect(jsonPath("$.resumo.valorVendidoCentavos").value(0));
        LocalDate hoje = relogio.hoje();
        // Meia-noite em São Paulo: um microssegundo antes já é o dia anterior.
        gravarEm(1, "VENDIDO", 1000, hoje.minusDays(29).atStartOfDay().minusNanos(1000));
        gravarEm(2, "VENDIDO", 200, hoje.minusDays(29).atStartOfDay());
        gravarEm(3, "NAO_VENDEU", 30, hoje.minusDays(6).atStartOfDay().minusNanos(1000));
        gravarEm(4, "VENDIDO", 4, hoje.minusDays(6).atStartOfDay());
        gravarEm(5, "ENVIADO", 5, hoje.atStartOfDay());

        resumo("?periodo=7D", 2, 1, 4).andExpect(jsonPath("$.pedidos[*].numero", contains(5, 4)));
        resumo("", 4, 2, 204).andExpect(jsonPath("$.pedidos", hasSize(4)));
        resumo("?periodo=TUDO&status=VENDIDO&antesDe=4", 5, 3, 1204)
                .andExpect(jsonPath("$.pedidos[*].numero", contains(2, 1)))
                .andExpect(jsonPath("$.temMais").value(false));
        for (String errado : new String[] {"?periodo=1D", "?status=OUTRO", "?antesDe=x"}) {
            painel.get(PAINEL + errado).andExpect(status().isBadRequest());
        }

        for (int numero = 6; numero <= 35; numero++) {
            gravarEm(numero, "ENVIADO", 1, hoje.atStartOfDay());
        }
        painel.get(PAINEL + "?periodo=TUDO").andExpect(jsonPath("$.pedidos", hasSize(30)))
                .andExpect(jsonPath("$.pedidos[29].numero").value(6)).andExpect(jsonPath("$.temMais").value(true));
        painel.get(PAINEL + "?periodo=TUDO&antesDe=6").andExpect(jsonPath("$.pedidos", hasSize(5)))
                .andExpect(jsonPath("$.temMais").value(false));
    }

    @Test
    void statusMudaEPodeSerCorrigido() throws Exception {
        site.post(PUBLICO, exemplo()).andExpect(status().isCreated());
        String rota = PAINEL + "/1/status";
        JsonNode vendido = ler(painel.put(rota, Map.of("status", "VENDIDO")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VENDIDO")));
        assertThat(ler(painel.put(rota, Map.of("status", "VENDIDO")).andExpect(status().isOk()))).isEqualTo(vendido);
        resumo("", 1, 1, 47790);
        painel.put(rota, Map.of("status", "NAO_VENDEU")).andExpect(status().isOk());
        resumo("", 1, 0, 0);
        painel.put(rota, Map.of("status", "ENVIADO")).andExpect(status().isOk())
                .andExpect(jsonPath("$.itens", hasSize(2)));
        painel.put(rota, Map.of()).andExpect(status().isBadRequest());
        painel.put(PAINEL + "/99/status", Map.of("status", "VENDIDO")).andExpect(status().isNotFound());
    }

    @Test
    void hortoNaoAlcancaPedidoNemAgendaDoVizinho() throws Exception {
        site.post(PUBLICO, exemplo()).andExpect(status().isCreated());
        Horto outro = criarHorto(admin);
        Navegador vizinho = painel(outro);
        vizinho.put(PAINEL + "/1/status", Map.of("status", "VENDIDO")).andExpect(status().isNotFound());
        vizinho.get(PAINEL + "?periodo=TUDO").andExpect(jsonPath("$.pedidos", hasSize(0)))
                .andExpect(jsonPath("$.existePedido").value(false))
                .andExpect(jsonPath("$.resumo.recebidos").value(0));
        Map<String, Object> agenda = agenda(vizinho);
        agenda.put("antecedenciaDias", 9);
        vizinho.put(ATENDIMENTO, agenda).andExpect(status().isOk());
        painel.get(ATENDIMENTO).andExpect(jsonPath("$.antecedenciaDias").value(1))
                .andExpect(jsonPath("$.versao").value(0));
        painel.get(PAINEL).andExpect(jsonPath("$.pedidos[0].status").value("ENVIADO"));
        // A mesma chave em outra loja é outro pedido, e o produto continua sendo de quem é.
        em(outro.host()).post(PUBLICO, exemplo()).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("ITEM_EM_FALTA"));
        admin.get("/api/admin/hortos").andExpect(
                jsonPath("$.hortos[?(@.id == " + horto.id() + ")].pedidos", contains(1)));
    }

    @Test
    void atendimentoGravaValidaEConfereVersao() throws Exception {
        painel.get(ATENDIMENTO).andExpect(status().isOk())
                .andExpect(jsonPath("$.horaLimite").value("14:00"))
                .andExpect(jsonPath("$.primeiraData").value(primeira.toString()))
                .andExpect(jsonPath("$.diasSemana", hasSize(6)));
        Map<String, Object> antiga = agenda(painel);
        atendimento(Map.of("diasSemana", List.of("DOM", "QUA"), "antecedenciaDias", 0, "horaLimite", "23:59",
                "fazRetirada", false)).andExpect(status().isOk())
                .andExpect(jsonPath("$.diasSemana", contains("QUA", "DOM")))
                .andExpect(jsonPath("$.horaLimite").value("23:59"))
                .andExpect(jsonPath("$.versao").value(1));
        String salva = ler(painel.get(ATENDIMENTO)).at("/primeiraData").asString();
        assertThat(LocalDate.parse(salva).getDayOfWeek().getValue()).isIn(3, 7);
        site.get("/api/publico/loja").andExpect(jsonPath("$.datas.primeira").value(salva))
                .andExpect(jsonPath("$.fazRetirada").value(false));
        painel.put(ATENDIMENTO, antiga).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("VERSAO_DESATUALIZADA"));

        for (Object[] caso : new Object[][] {{"diasSemana", List.of()}, {"diasSemana", null},
                {"antecedenciaDias", 31}, {"antecedenciaDias", -1}, {"antecedenciaDias", null}, {"horaLimite", ""},
                {"horaLimite", null}, {"fazRetirada", null}, {"versao", null}}) {
            Map<String, Object> mudanca = new LinkedHashMap<>();
            mudanca.put((String) caso[0], caso[1]);
            atendimento(mudanca).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.campos." + caso[0]).isNotEmpty());
        }
        atendimento(Map.of("fazRetirada", false, "fazEntrega", false)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.fazRetirada").isNotEmpty());
        for (Map<String, Object> errado : List.<Map<String, Object>>of(Map.of("horaLimite", "25:00"),
                Map.of("diasSemana", List.of("XXX")))) {
            atendimento(errado).andExpect(status().isBadRequest());
        }
    }

    private ResultActions atendimento(Map<String, Object> mudancas) throws Exception {
        Map<String, Object> entrada = agenda(painel);
        entrada.putAll(mudancas);
        return painel.put(ATENDIMENTO, entrada);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> agenda(Navegador quem) throws Exception {
        Map<String, Object> atual = json.convertValue(ler(quem.get(ATENDIMENTO)), LinkedHashMap.class);
        atual.remove("primeiraData");
        return atual;
    }

    private ResultActions resumo(String consulta, int recebidos, int vendidos, int valor) throws Exception {
        return painel.get(PAINEL + consulta).andExpect(status().isOk())
                .andExpect(jsonPath("$.existePedido").value(true))
                .andExpect(jsonPath("$.resumo.recebidos").value(recebidos))
                .andExpect(jsonPath("$.resumo.vendidos").value(vendidos))
                .andExpect(jsonPath("$.resumo.valorVendidoCentavos").value(valor));
    }

    private void gravarEm(int numero, String status, int total, LocalDateTime emSaoPaulo) {
        LocalDateTime utc = LocalDateTime.ofInstant(emSaoPaulo.atZone(relogio.fuso()).toInstant(), ZoneOffset.UTC);
        jdbc.update("insert into pedido (loja_id, numero, chave, status, total_centavos, data_desejada, modalidade, "
                        + "criado_em, status_em) values (?, ?, ?, ?, ?, '2027-01-12', 'RETIRADA', ?, ?)",
                horto.id(), numero, UUID.randomUUID().toString(), status, total, utc, utc);
    }

    private ResultActions conflito(Map<String, Object> pedido, String codigo) throws Exception {
        long antes = gravados();
        ResultActions resposta = site.post(PUBLICO, pedido).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value(codigo));
        assertThat(gravados()).isEqualTo(antes);
        return resposta;
    }

    private void invalido(String campo, Object valor, String marcado) throws Exception {
        // Um visitante novo por caso, para não esbarrar no limite por IP.
        JsonNode erro = ler(em(horto.host()).post(PUBLICO, com(campo, valor)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACAO")));
        assertThat(erro.get("campos").has(marcado)).as("%s: %s", marcado, erro).isTrue();
    }

    private List<ResultActions> aoMesmoTempo(int quantos, IntFunction<Object> corpo)
            throws Exception {
        CountDownLatch largada = new CountDownLatch(1);
        try (ExecutorService linhas = Executors.newFixedThreadPool(quantos)) {
            List<Future<ResultActions>> envios = IntStream.range(0, quantos)
                    .mapToObj(i -> linhas.submit((Callable<ResultActions>) () -> {
                        Navegador cliente = em(horto.host());
                        Object pedido = corpo.apply(i);
                        largada.await();
                        return cliente.post(PUBLICO, pedido);
                    })).toList();
            largada.countDown();
            List<ResultActions> respostas = new ArrayList<>();
            for (Future<ResultActions> envio : envios) {
                respostas.add(envio.get());
            }
            return respostas;
        }
    }

    private long gravados() {
        return jdbc.queryForObject("select count(*) from pedido where loja_id = ?", Long.class, horto.id());
    }

    private long produto(Navegador quem, String nome, long preco) throws Exception {
        return ler(quem.post("/api/painel/produtos", novoProduto(nome, preco)).andExpect(status().isCreated())).at("/id").asLong();
    }

    private static Map<String, Object> comVersao(Map<String, Object> dados, int versao) {
        dados.put("versao", versao);
        return dados;
    }

    private Map<String, Object> exemplo() {
        return com("modalidade", "ENTREGA");
    }

    private Map<String, Object> com(String campo, Object valor) {
        Map<String, Object> pedido = new LinkedHashMap<>();
        pedido.put("chave", UUID.randomUUID());
        pedido.put("itens", itens(peonias, 2, vaso, 1));
        pedido.put("dataDesejada", primeira);
        pedido.put("periodo", "MANHA");
        pedido.put("modalidade", "ENTREGA");
        pedido.put("clube", null);
        pedido.put("totalVistoCentavos", 47790);
        pedido.put(campo, valor);
        return pedido;
    }

    private static List<Map<String, Object>> itens(long... idsEQuantidades) {
        List<Map<String, Object>> itens = new ArrayList<>();
        for (int i = 0; i < idsEQuantidades.length; i += 2) {
            itens.add(Map.of("produtoId", idsEQuantidades[i], "quantidade", idsEQuantidades[i + 1]));
        }
        return itens;
    }
}
