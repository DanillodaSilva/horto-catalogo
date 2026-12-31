package br.com.horto.pedidos;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import br.com.horto.comum.portas.MesDaLoja;
import br.com.horto.comum.tempo.Relogio;
import br.com.horto.midia.ImagensDeTeste;
import br.com.horto.produtos.Produtos;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class AgendaPainelTest extends BaseApi {

    private static final String PAINEL = "/api/painel/pedidos";

    @Autowired
    private PedidoRepositorio pedidos;

    @Autowired
    private Produtos produtos;

    @Autowired
    private Relogio relogio;

    private Navegador admin;
    private Horto horto;
    private Navegador painel;

    @BeforeEach
    void preparar() throws Exception {
        admin = admin();
        horto = criarHorto(admin);
        painel = painel(horto);
    }

    /** 31/12 às 23:59:59 em São Paulo já é 01/01 em UTC. */
    @Test
    void viradaDoDiaDoMesEDoAnoEmSaoPaulo() {
        Instant meiaNoite = Instant.parse("2027-01-01T03:00:00Z");
        gravar(1, "VENDIDO", 1, "2026-12-31", Instant.parse("2026-12-01T02:59:59.999999Z"));
        gravar(2, "VENDIDO", 20, "2026-12-31", Instant.parse("2026-12-01T03:00:00Z"));
        gravar(3, "VENDIDO", 300, "2027-01-06", meiaNoite.minusNanos(1000));
        gravar(4, "VENDIDO", 4000, "2027-01-07", meiaNoite);
        gravar(5, "ENVIADO", 50000, "2026-12-31", meiaNoite.minusNanos(1000));
        gravar(6, "NAO_VENDEU", 600000, "2026-12-31", meiaNoite);
        gravar(7, "ENVIADO", 1, "2027-03-01", Instant.parse("2026-11-01T12:00:00Z"));

        AgendaPainel antes = em(meiaNoite.minusMillis(1)).agenda(horto.id());
        assertThat(antes.mes()).isEqualTo(YearMonth.of(2026, 12));
        assertThat(antes.vendidoCentavos()).isEqualTo(320);
        assertThat(antes.esperando()).isEqualTo(2);
        assertThat(antes.dias()).hasSize(7);
        assertThat(antes.dias().getFirst()).isEqualTo(new AgendaPainel.Dia(LocalDate.of(2026, 12, 31), 3));
        assertThat(antes.dias().getLast()).isEqualTo(new AgendaPainel.Dia(LocalDate.of(2027, 1, 6), 1));
        assertThat(antes.dias().get(1).pedidos()).isZero();
        assertThat(em(meiaNoite.minusMillis(1)).noMes(List.of(horto.id())))
                .containsEntry(horto.id(), new MesDaLoja(3, 2));

        AgendaPainel depois = em(meiaNoite).agenda(horto.id());
        assertThat(depois.mes()).isEqualTo(YearMonth.of(2027, 1));
        assertThat(depois.vendidoCentavos()).isEqualTo(4000);
        assertThat(depois.dias().getFirst().data()).isEqualTo(LocalDate.of(2027, 1, 1));
        assertThat(depois.dias().getLast()).isEqualTo(new AgendaPainel.Dia(LocalDate.of(2027, 1, 7), 1));
        assertThat(em(meiaNoite).noMes(List.of(horto.id()))).containsEntry(horto.id(), new MesDaLoja(2, 1));
        assertThat(em(meiaNoite).noMes(List.of())).isEmpty();
    }

    @Test
    void venderSomaEDesfazerTiraDoTotal() throws Exception {
        LocalDate hoje = relogio.hoje();
        gravar(1, "ENVIADO", 5000, hoje.plusDays(2).toString(), relogio.agora());
        painel.get(PAINEL + "/agenda").andExpect(status().isOk())
                .andExpect(jsonPath("$.mes").value(YearMonth.from(hoje).toString()))
                .andExpect(jsonPath("$.vendidoCentavos").value(0)).andExpect(jsonPath("$.esperando").value(1))
                .andExpect(jsonPath("$.dias[2].data").value(hoje.plusDays(2).toString()))
                .andExpect(jsonPath("$.dias[*].pedidos", contains(0, 0, 1, 0, 0, 0, 0)));
        mudar("VENDIDO", 5000, 0, 1);
        admin.get("/api/admin/hortos")
                .andExpect(jsonPath("$.hortos[?(@.id == " + horto.id() + ")].pedidosNoMes", contains(1)))
                .andExpect(jsonPath("$.hortos[?(@.id == " + horto.id() + ")].vendasNoMes", contains(1)))
                .andExpect(jsonPath("$.resumo.pedidosNoMes").isNumber())
                .andExpect(jsonPath("$.resumo.vendasNoMes").isNumber());
        mudar("ENVIADO", 0, 1, 1);
        mudar("NAO_VENDEU", 0, 0, 0);
    }

    @Test
    void filtroPorDiaEFaixa() throws Exception {
        LocalDate hoje = relogio.hoje();
        Instant agora = relogio.agora();
        gravar(1, "ENVIADO", 1, hoje.plusDays(6).toString(), agora);
        gravar(2, "NAO_VENDEU", 20, hoje.toString(), agora);
        gravar(3, "VENDIDO", 300, hoje.toString(), agora);
        gravar(4, "ENVIADO", 4000, hoje.plusDays(7).toString(), agora);
        painel.get(PAINEL + "?dia=" + hoje).andExpect(status().isOk())
                .andExpect(jsonPath("$.pedidos[*].numero", contains(2, 3)))
                .andExpect(jsonPath("$.pedidos[0].periodo").isEmpty())
                .andExpect(jsonPath("$.resumo.recebidos").value(2))
                .andExpect(jsonPath("$.resumo.valorVendidoCentavos").value(300));
        // Período, página e assinatura não contam quando há dia.
        painel.get(PAINEL + "?dia=" + hoje + "&ate=" + hoje.plusDays(6) + "&periodo=X&antesDe=1&assinatura=true")
                .andExpect(jsonPath("$.pedidos[*].numero", contains(2, 3, 1)))
                .andExpect(jsonPath("$.resumo.recebidos").value(3)).andExpect(jsonPath("$.temMais").value(false));
        painel.get(PAINEL + "?dia=" + hoje + "&ate=" + hoje.plusDays(31) + "&status=ENVIADO")
                .andExpect(jsonPath("$.pedidos[*].numero", contains(1, 4)))
                .andExpect(jsonPath("$.resumo.recebidos").value(4));

        recusar("?ate=" + hoje, "ate");
        recusar("?dia=" + hoje + "&ate=" + hoje.minusDays(1), "ate");
        recusar("?dia=" + hoje + "&ate=" + hoje.plusDays(32), "ate");
        recusar("?dia=" + hoje + "&ate=amanha", "ate");
        for (String errado : new String[] {"", "2027-02-30", "12/01/2027", "%2B999999999-01-01", "0000-01-01"}) {
            recusar("?dia=" + errado, "dia");
        }

        jdbc.batchUpdate("insert into pedido (loja_id, numero, chave, status, total_centavos, data_desejada, "
                + "modalidade, criado_em, status_em) values (?, ?, uuid(), 'ENVIADO', 1, '2030-01-01', 'ENTREGA', "
                + "utc_timestamp(6), utc_timestamp(6))", IntStream.rangeClosed(10, 210)
                .mapToObj(n -> new Object[] {horto.id(), n}).toList());
        painel.get(PAINEL + "?dia=2030-01-01").andExpect(jsonPath("$.pedidos", hasSize(200)))
                .andExpect(jsonPath("$.temMais").value(true)).andExpect(jsonPath("$.resumo.recebidos").value(201));
    }

    @Test
    void itemMostraAFotoQueOProdutoTemHoje() throws Exception {
        String foto = ler(painel.enviarFoto("/api/painel/midia", ImagensDeTeste.jpeg(60, 60))).at("/id").asString();
        Map<String, Object> comFoto = novoProduto("Com foto", 100);
        comFoto.put("fotoId", foto);
        long id = ler(painel.post("/api/painel/produtos", comFoto).andExpect(status().isCreated())).at("/id").asLong();
        String primeira = ler(em(horto.host()).get("/api/publico/loja")).at("/datas/primeira").asString();
        em(horto.host()).post("/api/publico/pedidos", Map.of("chave", UUID.randomUUID(), "itens",
                List.of(Map.of("produtoId", id, "quantidade", 1)), "dataDesejada", primeira, "periodo", "MANHA",
                "modalidade", "RETIRADA", "totalVistoCentavos", 100)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.itens[0].fotoId").doesNotExist());
        painel.get(PAINEL).andExpect(jsonPath("$.pedidos[0].itens[0].fotoId").value(foto));
        painel.get(PAINEL + "?dia=" + primeira).andExpect(jsonPath("$.pedidos[0].itens[0].fotoId").value(foto));
        painel.put(PAINEL + "/1/status", Map.of("status", "VENDIDO"))
                .andExpect(jsonPath("$.itens[0].fotoId").value(foto));
        painel.delete("/api/painel/produtos/" + id).andExpect(status().isNoContent());
        painel.get(PAINEL).andExpect(jsonPath("$.pedidos[0].itens[0].fotoId").isEmpty())
                .andExpect(jsonPath("$.pedidos[0].itens[0].nome").value("Com foto"));
    }

    @Test
    void agendaNaoMisturaLojas() throws Exception {
        LocalDate hoje = relogio.hoje();
        gravar(1, "VENDIDO", 5000, hoje.toString(), relogio.agora());
        gravar(2, "ENVIADO", 5000, hoje.toString(), relogio.agora());
        Navegador vizinho = painel(criarHorto(admin));
        vizinho.get(PAINEL + "/agenda").andExpect(jsonPath("$.vendidoCentavos").value(0))
                .andExpect(jsonPath("$.esperando").value(0))
                .andExpect(jsonPath("$.dias[*].pedidos", contains(0, 0, 0, 0, 0, 0, 0)));
        vizinho.get(PAINEL + "?dia=" + hoje).andExpect(jsonPath("$.pedidos", hasSize(0)))
                .andExpect(jsonPath("$.resumo.recebidos").value(0));
    }

    private void mudar(String status, int vendido, int esperando, int noDia) throws Exception {
        painel.put(PAINEL + "/1/status", Map.of("status", status)).andExpect(status().isOk());
        painel.get(PAINEL + "/agenda").andExpect(jsonPath("$.vendidoCentavos").value(vendido))
                .andExpect(jsonPath("$.esperando").value(esperando))
                .andExpect(jsonPath("$.dias[2].pedidos").value(noDia));
    }

    private void recusar(String consulta, String campo) throws Exception {
        painel.get(PAINEL + consulta).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACAO"))
                .andExpect(jsonPath("$.campos." + campo).isNotEmpty());
    }

    private PedidosServico em(Instant agora) {
        return new PedidosServico(pedidos, produtos, new Relogio(Clock.fixed(agora, ZoneOffset.UTC)));
    }

    private void gravar(int numero, String status, long total, String dia, Instant quando) {
        LocalDateTime utc = LocalDateTime.ofInstant(quando, ZoneOffset.UTC);
        jdbc.update("insert into pedido (loja_id, numero, chave, status, total_centavos, data_desejada, modalidade, "
                        + "criado_em, status_em) values (?, ?, ?, ?, ?, ?, 'RETIRADA', ?, ?)",
                horto.id(), numero, UUID.randomUUID().toString(), status, total, dia, utc, utc);
    }
}
