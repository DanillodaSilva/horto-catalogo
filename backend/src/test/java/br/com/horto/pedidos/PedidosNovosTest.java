package br.com.horto.pedidos;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import br.com.horto.comum.tempo.Relogio;
import jakarta.persistence.EntityManagerFactory;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;

@ExtendWith(OutputCaptureExtension.class)
class PedidosNovosTest extends BaseApi {

    private static final String PUBLICO = "/api/publico/pedidos";
    private static final String PAINEL = "/api/painel/pedidos";
    private static final String NOVOS = PAINEL + "/novos";
    private static final String VISTOS = PAINEL + "/vistos";

    @Autowired
    private EntityManagerFactory fabrica;

    @Autowired
    private Relogio relogio;

    private Navegador admin;
    private Horto horto;
    private Navegador painel;
    private long aurora;
    private long vaso;
    private long cesta;
    private String primeira;

    @BeforeEach
    void preparar() throws Exception {
        admin = admin();
        horto = criarHorto(admin);
        painel = painel(horto);
        painel.put("/api/painel/clube", clube(0)).andExpect(status().isOk());
        aurora = produto("Buquê Aurora");
        vaso = produto("Vaso de barro");
        cesta = produto("Cesta");
        primeira = ler(em(horto.host()).get("/api/publico/loja")).at("/datas/primeira").asString();
    }

    @Test
    void semPedidoEComUmSo() throws Exception {
        painel.get(NOVOS).andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.naoVistos").value(0)).andExpect(jsonPath("$.ultimoId").value(0))
                .andExpect(jsonPath("$.pedidos", hasSize(0)));

        pedir(null, aurora);

        long id = idDo(1);
        Instant antes = relogio.agora();
        JsonNode novos = ler(painel.get(NOVOS).andExpect(jsonPath("$.naoVistos").value(1))
                .andExpect(jsonPath("$.ultimoId").value(id)).andExpect(jsonPath("$.pedidos", hasSize(1)))
                .andExpect(jsonPath("$.pedidos[0].id").value(id)).andExpect(jsonPath("$.pedidos[0].numero").value(1))
                .andExpect(jsonPath("$.pedidos[0].totalCentavos").value(1000))
                .andExpect(jsonPath("$.pedidos[0].data").value(primeira))
                .andExpect(jsonPath("$.pedidos[0].periodo").value("MANHA"))
                .andExpect(jsonPath("$.pedidos[0].modalidade").value("ENTREGA")));
        assertThat(novos.propertyNames()).containsExactly("agora", "naoVistos", "ultimoId", "pedidos");
        assertThat(novos.get("agora").asString()).endsWith("Z");
        assertThat(Instant.parse(novos.get("agora").asString())).isBetween(antes, relogio.agora())
                .isAfterOrEqualTo(Instant.parse(novos.at("/pedidos/0/criadoEm").asString()));
        // Fechado: um campo a mais aqui poderia ser dado de quem comprou.
        assertThat(novos.at("/pedidos/0").propertyNames()).containsExactlyInAnyOrder("id", "numero", "resumo",
                "totalCentavos", "data", "periodo", "modalidade", "criadoEm");
        painel.get(PAINEL).andExpect(jsonPath("$.pedidos[0].id").value(id))
                .andExpect(jsonPath("$.pedidos[0].visto").value(false))
                .andExpect(jsonPath("$.pedidos[0].criadoEm").value(novos.at("/pedidos/0/criadoEm").asString()));
    }

    @Test
    void resumoDizOQueFoiPedido() throws Exception {
        pedir(null, aurora);
        pedir(null, aurora, vaso, cesta);
        pedir("SEMANAL", vaso, aurora);
        pedir("SEMANAL", cesta);
        pedir("SEMANAL");
        pedir("QUINZENAL");
        pedir("MENSAL");
        painel.get(NOVOS).andExpect(jsonPath("$.pedidos[*].resumo", contains("Assinatura média, uma vez por mês",
                "Assinatura média, a cada 15 dias", "Assinatura média, toda semana", "Cesta e mais 1",
                "Vaso de barro e mais 2", "Buquê Aurora e mais 2", "Buquê Aurora")));
    }

    @Test
    void trazOsVinteMaisNovosEContaTodos() throws Exception {
        gravar(1, 20);
        painel.get(NOVOS).andExpect(jsonPath("$.naoVistos").value(20))
                .andExpect(jsonPath("$.pedidos[*].numero", contains(descendo(20, 1))));
        gravar(21, 21);
        long ultimo = idDo(21);
        painel.get(NOVOS).andExpect(jsonPath("$.naoVistos").value(21)).andExpect(jsonPath("$.ultimoId").value(ultimo))
                .andExpect(jsonPath("$.pedidos[*].numero", contains(descendo(21, 2))));

        // Visto sai da lista, mas continua valendo como o último da loja.
        ver(ultimo).andExpect(status().isNoContent());
        painel.get(NOVOS).andExpect(jsonPath("$.naoVistos").value(20)).andExpect(jsonPath("$.ultimoId").value(ultimo))
                .andExpect(jsonPath("$.pedidos[*].numero", contains(descendo(20, 1))));
    }

    @Test
    void maisPedidosNaoFazemMaisConsultas() throws Exception {
        Statistics contagem = fabrica.unwrap(SessionFactory.class).getStatistics();
        contagem.setStatisticsEnabled(true);
        try {
            gravar(1, 1);
            long comUm = consultas(contagem);
            gravar(2, 20);
            assertThat(consultas(contagem)).isEqualTo(comUm);
        } finally {
            contagem.setStatisticsEnabled(false);
        }
    }

    @Test
    void repetirNaoMudaAHoraEmQueFoiVisto() throws Exception {
        gravar(1, 3);
        ver(idDo(1), idDo(2), idDo(1)).andExpect(status().isNoContent());
        List<Object> antes = vistos(horto);
        assertThat(antes).hasSize(3);
        assertThat(antes.subList(0, 2)).doesNotContainNull();
        assertThat(antes.get(2)).isNull();
        ver(idDo(1), idDo(2)).andExpect(status().isNoContent());
        assertThat(vistos(horto)).isEqualTo(antes);
        painel.get(NOVOS).andExpect(jsonPath("$.pedidos[*].numero", contains(3)));
        painel.get(PAINEL).andExpect(jsonPath("$.pedidos[*].visto", contains(false, true, true)));
    }

    @Test
    void idsForaDoFormatoMarcamOCampo() throws Exception {
        gravar(1, 1);
        long id = idDo(1);
        for (List<Long> errados : Arrays.asList(null, List.<Long>of(), Collections.nCopies(101, id), List.of(id, 0L),
                List.of(id, -1L), Arrays.asList(id, null))) {
            Map<String, Object> corpo = new LinkedHashMap<>();
            corpo.put("ids", errados);
            painel.post(VISTOS, corpo).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.codigo").value("VALIDACAO"))
                    .andExpect(jsonPath("$.campos.length()").value(1)).andExpect(jsonPath("$.campos.ids").isNotEmpty());
        }
        for (String corpo : new String[] {"{\"ids\":[\"x\"]}", "{\"ids\":[1.5]}", "{\"ids\":[1],\"loja\":1}"}) {
            painel.post(VISTOS, corpo).andExpect(status().isBadRequest());
        }
        assertThat(vistos(horto)).containsOnlyNulls();

        List<Long> cem = new ArrayList<>(IntStream.range(0, 99).mapToObj(i -> Long.MAX_VALUE - i).toList());
        cem.add(id);
        painel.post(VISTOS, Map.of("ids", cem)).andExpect(status().isNoContent());
        assertThat(vistos(horto)).doesNotContainNull();
    }

    @Test
    void semTokenOuSemEntrarNaoMarca() throws Exception {
        gravar(1, 1);
        Navegador semToken = painel.copiarPara("painel.localhost").sem("XSRF-TOKEN");
        semToken.post(VISTOS, Map.of("ids", List.of(idDo(1)))).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigo").value("CSRF_INVALIDO"));
        visitante("painel.localhost").post(VISTOS, Map.of("ids", List.of(idDo(1))))
                .andExpect(status().isUnauthorized());
        em("painel.localhost").get(NOVOS).andExpect(status().isUnauthorized());
        admin.get(NOVOS).andExpect(status().isNotFound());
        assertThat(vistos(horto)).containsOnlyNulls();
    }

    @Test
    void cadaHortoSoVeEMarcaOsSeus(CapturedOutput saida) throws Exception {
        pedir(null, aurora);
        Horto outro = criarHorto(admin);
        Navegador vizinho = painel(outro);
        vizinho.comIp("203.0.113.78");
        vizinho.get(NOVOS).andExpect(jsonPath("$.naoVistos").value(0)).andExpect(jsonPath("$.ultimoId").value(0))
                .andExpect(jsonPath("$.pedidos", hasSize(0)));

        // Igual à resposta de um id que não existe.
        for (long id : new long[] {idDo(1), Long.MAX_VALUE}) {
            assertThat(vizinho.post(VISTOS, Map.of("ids", List.of(id))).andExpect(status().isNoContent())
                    .andReturn().getResponse().getContentAsString()).isEmpty();
        }
        assertThat(vistos(horto)).containsOnlyNulls();
        painel.get(NOVOS).andExpect(jsonPath("$.naoVistos").value(1));
        assertThat(saida.getAll()).doesNotContain("203.0.113.78", outro.email(), horto.email(), "Buquê Aurora");
    }

    @Test
    void mudarOStatusMarcaComoVistoEDesfazerNaoDesmarca() throws Exception {
        gravar(1, 2);
        mudar("VENDIDO");
        List<Object> marcado = vistos(horto);
        assertThat(marcado.get(0)).isNotNull();
        assertThat(marcado.get(1)).isNull();
        mudar("ENVIADO");
        assertThat(vistos(horto)).isEqualTo(marcado);
        // Visto não é respondido: os dois continuam esperando resposta.
        painel.get(PAINEL + "/agenda").andExpect(jsonPath("$.esperando").value(2));
        painel.get(NOVOS).andExpect(jsonPath("$.pedidos[*].numero", contains(2)));
    }

    private void mudar(String status) throws Exception {
        painel.put(PAINEL + "/1/status", Map.of("status", status)).andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(idDo(1))).andExpect(jsonPath("$.visto").value(true));
    }

    private ResultActions ver(Long... ids) throws Exception {
        return painel.post(VISTOS, Map.of("ids", List.of(ids)));
    }

    private long consultas(Statistics contagem) throws Exception {
        contagem.clear();
        painel.get(NOVOS).andExpect(status().isOk());
        return contagem.getPrepareStatementCount();
    }

    private static Integer[] descendo(int de, int ate) {
        return IntStream.iterate(de, n -> n >= ate, n -> n - 1).boxed().toArray(Integer[]::new);
    }

    private long idDo(int numero) {
        return jdbc.queryForObject("select id from pedido where loja_id = ? and numero = ?", Long.class, horto.id(),
                numero);
    }

    private List<Object> vistos(Horto de) {
        return jdbc.queryForList("select visto_em from pedido where loja_id = ? order by numero", Object.class,
                de.id());
    }

    /** Direto no banco, para não esbarrar no limite de pedidos por visitante. */
    private void gravar(int primeiro, int ultimo) {
        for (int numero = primeiro; numero <= ultimo; numero++) {
            jdbc.update("insert into pedido (loja_id, numero, chave, status, total_centavos, data_desejada, "
                    + "modalidade, criado_em, status_em) values (?, ?, uuid(), 'ENVIADO', 1000, '2027-01-12', "
                    + "'RETIRADA', utc_timestamp(6), utc_timestamp(6))", horto.id(), numero);
            jdbc.update("insert into pedido_item (pedido_id, ordem, produto_id, nome, preco_centavos, quantidade) "
                    + "values (?, 0, ?, 'Buquê Aurora', 1000, 1)", idDo(numero), aurora);
        }
    }

    private long produto(String nome) throws Exception {
        return ler(painel.post("/api/painel/produtos", novoProduto(nome, 1000)).andExpect(status().isCreated()))
                .at("/id").asLong();
    }

    /** Pelo site, com uma unidade de cada produto e a assinatura média no ritmo dado, se houver. */
    private void pedir(String ritmo, long... ids) throws Exception {
        long assinatura = ritmo == null ? 0 : switch (ritmo) {
            case "SEMANAL" -> 42840;
            case "QUINZENAL" -> 22610;
            default -> 11900;
        };
        Map<String, Object> pedido = new LinkedHashMap<>();
        pedido.put("chave", UUID.randomUUID());
        pedido.put("itens", Arrays.stream(ids).mapToObj(id -> Map.of("produtoId", id, "quantidade", 1)).toList());
        pedido.put("dataDesejada", primeira);
        pedido.put("periodo", "MANHA");
        pedido.put("modalidade", "ENTREGA");
        pedido.put("clube", ritmo == null ? null
                : Map.of("tamanho", "M", "ritmo", ritmo, "vistoCentavos", assinatura));
        pedido.put("totalVistoCentavos", 1000L * ids.length + assinatura);
        em(horto.host()).post(PUBLICO, pedido).andExpect(status().isCreated());
    }
}
