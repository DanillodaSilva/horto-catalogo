package br.com.horto.clube;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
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
import org.springframework.test.web.servlet.ResultActions;

class ClubeTest extends BaseApi {

    private static final String ROTA = "/api/painel/clube";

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
    void gravaDevolveEmOrdemEConfereAVersao() throws Exception {
        String vazio = painel.get(ROTA).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(vazio).isEqualTo("{\"ativo\":false,\"descontoSemanal\":0,\"descontoQuinzenal\":0,"
                + "\"tamanhos\":[],\"versao\":0}");
        assertThat(linhas()).isZero();

        String salvo = painel.put(ROTA, clube(0)).andExpect(status().isOk())
                .andExpect(jsonPath("$.versao").value(1))
                .andExpect(jsonPath("$.tamanhos[*].tamanho", contains("P", "M")))
                .andExpect(jsonPath("$.tamanhos[1].nome").value("Média"))
                .andExpect(jsonPath("$.tamanhos[0].apoio").isEmpty())
                .andReturn().getResponse().getContentAsString();
        assertThat(painel.get(ROTA).andReturn().getResponse().getContentAsString()).isEqualTo(salvo);
        for (int velha : new int[] {0, 2}) {
            painel.put(ROTA, clube(velha)).andExpect(status().isConflict())
                    .andExpect(jsonPath("$.codigo").value("VERSAO_DESATUALIZADA"));
        }
        loja().andExpect(jsonPath("$.clube.descontoSemanal").value(10))
                .andExpect(jsonPath("$.clube.tamanhos[1].precoCentavos").value(11900))
                .andExpect(jsonPath("$.clube.versao").doesNotExist())
                .andExpect(jsonPath("$.clube.ativo").doesNotExist());

        // O envio troca tudo: o tamanho que não veio sai.
        Map<String, Object> menor = clube(1);
        menor.put("tamanhos", List.of(tamanho("G", "Grande", " ", 200_000)));
        painel.put(ROTA, menor).andExpect(status().isOk()).andExpect(jsonPath("$.versao").value(2))
                .andExpect(jsonPath("$.tamanhos[*].tamanho", contains("G")))
                .andExpect(jsonPath("$.tamanhos[0].apoio").isEmpty());
        Map<String, Object> desligada = clube(2);
        desligada.put("ativo", false);
        painel.put(ROTA, desligada).andExpect(status().isOk());
        loja().andExpect(jsonPath("$.clube").isEmpty());
        desligada.put("versao", 3);
        desligada.put("tamanhos", List.of());
        painel.put(ROTA, desligada).andExpect(status().isOk()).andExpect(jsonPath("$.tamanhos", hasSize(0)));
    }

    @Test
    void osPrimeirosEnviosAoMesmoTempoGravamUmSo() throws Exception {
        CountDownLatch largada = new CountDownLatch(1);
        try (ExecutorService linhas = Executors.newFixedThreadPool(4)) {
            List<Future<Integer>> envios = IntStream.range(0, 4).mapToObj(i -> linhas.submit((Callable<Integer>) () -> {
                Navegador copia = painel.copiarPara("painel.localhost");
                largada.await();
                return copia.put(ROTA, clube(0)).andReturn().getResponse().getStatus();
            })).toList();
            largada.countDown();
            int gravados = 0;
            for (Future<Integer> envio : envios) {
                assertThat(envio.get()).isIn(200, 409);
                gravados += envio.get() == 200 ? 1 : 0;
            }
            assertThat(gravados).isEqualTo(1);
        }
        painel.get(ROTA).andExpect(jsonPath("$.versao").value(1)).andExpect(jsonPath("$.tamanhos", hasSize(2)));
    }

    @Test
    void entradaInvalidaMarcaOCampo() throws Exception {
        for (String desconto : new String[] {"descontoSemanal", "descontoQuinzenal"}) {
            for (Object valor : new Object[] {-1, 31, null}) {
                recusar(desconto, valor, desconto, "Use um desconto de 0 a 30%.");
            }
        }
        recusar("ativo", null, "ativo", "Atualize a página.");
        recusar("versao", null, "versao", "Atualize a página.");
        recusar("tamanhos", null, "tamanhos", "Atualize a página.");
        recusar("tamanhos", List.of(), "tamanhos", "Preencha pelo menos um tamanho para ligar.");
        recusar("tamanhos", List.of(tamanho("P", "A", null, 100), tamanho("P", "B", null, 100)), "tamanhos",
                "Cada tamanho aparece uma vez.");
        recusar("tamanhos", List.of(tamanho("P", "A", null, 100), tamanho("M", "B", null, 100),
                tamanho("G", "C", null, 100), tamanho("G", "D", null, 100)), "tamanhos",
                "Cada tamanho aparece uma vez.");
        recusar("tamanhos", List.of(tamanho("P", " ", null, 100)), "tamanhos[0].nome", "Escreva o nome do tamanho.");
        recusar("tamanhos", List.of(tamanho("P", "a".repeat(31), null, 100)), "tamanhos[0].nome",
                "Use até 30 letras.");
        recusar("tamanhos", List.of(tamanho("P", "A", "a".repeat(41), 100)), "tamanhos[0].apoio",
                "Use até 40 letras.");
        for (long preco : new long[] {99, 200_001}) {
            recusar("tamanhos", List.of(tamanho("P", "A", null, 100), tamanho("M", "B", null, preco)),
                    "tamanhos[1].precoCentavos", "Use um preço de R$ 1,00 a R$ 2.000,00.");
        }
        assertThat(linhas()).isZero();
    }

    @Test
    void umHortoNaoAlcancaAAssinaturaDoOutro() throws Exception {
        painel.put(ROTA, clube(0)).andExpect(status().isOk());
        Navegador vizinho = painel(criarHorto(admin));
        vizinho.get(ROTA + "?lojaId=" + horto.id()).andExpect(jsonPath("$.versao").value(0))
                .andExpect(jsonPath("$.tamanhos", hasSize(0)));
        Map<String, Object> dele = clube(0);
        dele.put("descontoSemanal", 30);
        vizinho.put(ROTA, dele).andExpect(status().isOk());
        painel.get(ROTA).andExpect(jsonPath("$.descontoSemanal").value(10))
                .andExpect(jsonPath("$.versao").value(1));
    }

    private void recusar(String campo, Object valor, String marcado, String mensagem) throws Exception {
        Map<String, Object> clube = clube(0);
        clube.put(campo, valor);
        painel.put(ROTA, clube).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACAO"))
                .andExpect(jsonPath("$.campos['" + marcado + "']").value(mensagem));
    }

    private ResultActions loja() throws Exception {
        return em(horto.host()).get("/api/publico/loja").andExpect(status().isOk());
    }

    private long linhas() {
        return jdbc.queryForObject("select count(*) from clube where loja_id = ?", Long.class, horto.id());
    }
}
