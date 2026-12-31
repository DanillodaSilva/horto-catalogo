package br.com.horto.seguranca;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import br.com.horto.endereco.Letra;
import br.com.horto.endereco.Modelo;
import br.com.horto.midia.ImagensDeTeste;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import tools.jackson.databind.JsonNode;

/** O horto não vê nem muda o estilo da loja. As rotas saem do próprio servidor: uma nova também é conferida. */
class PainelSemVisualTest extends BaseApi {

    /** Sem {@code papel}, que em {@code /api/acesso/eu} é o papel do usuário. */
    private static final Set<String> CAMPOS_PROIBIDOS = Set.of("modelo", "letra", "cores", "visual", "cantos",
            "capaid", "logoid", "frase", "sobre", "fundo", "faixa", "botao", "contorno", "abertura");
    private static final Set<String> VALORES_PROIBIDOS = Stream.concat(
            Stream.of(Modelo.values()).map(Enum::name), Stream.of(Letra.values()).map(Enum::name))
            .collect(Collectors.toSet());

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mapeadas;

    @Test
    void nenhumaRespostaDoPainelMostraOEstilo() throws Exception {
        Navegador admin = admin();
        for (Modelo modelo : Modelo.values()) {
            Map<String, ResultActions> respostas = new LinkedHashMap<>();
            Horto horto = criarHorto(admin, Map.of("modelo", modelo.name()));
            Navegador painel = painel(horto);
            respostas.put("PUT /api/painel/clube", painel.put("/api/painel/clube", clube(0)));
            respostas.put("GET /api/painel/clube", painel.get("/api/painel/clube"));
            ResultActions foto = painel.enviarFoto("/api/painel/midia", ImagensDeTeste.jpeg(60, 60));
            respostas.put("POST /api/painel/midia", foto);
            Map<String, Object> produto = novoProduto("Peônias", 21900);
            produto.put("ocasioes", List.of("AMOR"));
            produto.put("luz", List.of("SOMBRA"));
            produto.put("cor", "ROSA");
            produto.put("fotoId", ler(foto).at("/id").asString());
            ResultActions criado = painel.post("/api/painel/produtos", produto);
            respostas.put("POST /api/painel/produtos", criado);
            long id = ler(criado).at("/id").asLong();
            pedir(horto, id);
            produto.put("versao", 0);
            String rota = "/api/painel/produtos/" + id;
            respostas.put("PUT /api/painel/produtos/{id}", painel.put(rota, produto));
            respostas.put("PUT /api/painel/produtos/{id}/venda", painel.put(rota + "/venda", Map.of("aVenda", true)));
            respostas.put("GET /api/painel/produtos", painel.get("/api/painel/produtos"));
            respostas.put("GET /api/painel/pedidos", painel.get("/api/painel/pedidos"));
            respostas.put("GET /api/painel/pedidos/agenda", painel.get("/api/painel/pedidos/agenda"));
            ResultActions novos = painel.get("/api/painel/pedidos/novos").andExpect(jsonPath("$.naoVistos").value(1));
            respostas.put("GET /api/painel/pedidos/novos", novos);
            respostas.put("POST /api/painel/pedidos/vistos", painel.post("/api/painel/pedidos/vistos",
                    Map.of("ids", List.of(ler(novos).at("/ultimoId").asLong()))));
            respostas.put("PUT /api/painel/pedidos/{numero}/status",
                    painel.put("/api/painel/pedidos/1/status", Map.of("status", "VENDIDO")));
            ResultActions atendimento = painel.get("/api/painel/atendimento");
            respostas.put("GET /api/painel/atendimento", atendimento);
            @SuppressWarnings("unchecked")
            Map<String, Object> novo = json.convertValue(ler(atendimento), LinkedHashMap.class);
            novo.remove("primeiraData");
            respostas.put("PUT /api/painel/atendimento", painel.put("/api/painel/atendimento", novo));
            respostas.put("GET /api/painel/link", painel.get("/api/painel/link"));
            respostas.put("DELETE /api/painel/produtos/{id}", painel.delete(rota));

            assertThat(respostas.keySet()).as("toda rota do painel precisa de uma resposta aqui")
                    .containsExactlyInAnyOrderElementsOf(rotas("/api/painel"));
            respostas.put("GET /api/acesso/eu", painel.get("/api/acesso/eu"));
            for (Map.Entry<String, ResultActions> resposta : respostas.entrySet()) {
                resposta.getValue().andExpect(status().is2xxSuccessful());
                if (!resposta.getKey().startsWith("DELETE")) {
                    assertThat(proibidos(ler(resposta.getValue()), "")).as(resposta.getKey()).isEmpty();
                }
            }
        }
    }

    /** Sem isto, uma conferência que nunca acha nada passaria do mesmo jeito. */
    @Test
    void aConferenciaAchaOEstiloOndeEleExiste() throws Exception {
        JsonNode loja = ler(em(criarHorto(admin()).host()).get("/api/publico/loja"));
        assertThat(proibidos(loja, "")).contains("/visual", "/visual/modelo", "/visual/letra", "/visual/cores/fundo");
    }

    @Test
    void hortoRecebe404EmTodaRotaDaAdministracao() throws Exception {
        Navegador admin = admin();
        Horto horto = criarHorto(admin);
        Navegador painel = painel(horto);
        JsonNode antes = ler(admin.get("/api/admin/hortos/" + horto.id()));
        Set<String> rotas = rotas("/api/admin");
        assertThat(rotas).hasSizeGreaterThan(10).contains("PUT /api/admin/hortos/{id}/visual");
        for (String rota : rotas) {
            String[] partes = rota.split(" ");
            String caminho = partes[1].replace("{id}", String.valueOf(horto.id()));
            Object corpo = partes[0].equals("PUT") || partes[0].equals("POST") ? visual(0) : null;
            painel.pedir(HttpMethod.valueOf(partes[0]), caminho, corpo).andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.codigo").value("NAO_ENCONTRADO"));
            // A sessão copiada para o endereço da administração também não serve.
            painel.copiarPara("admin.localhost").pedir(HttpMethod.valueOf(partes[0]), caminho, corpo)
                    .andExpect(status().isUnauthorized());
        }
        for (String rota : new String[] {"/api/painel/visual", "/api/painel/link", "/api/painel/hortos/visual"}) {
            assertThat(painel.put(rota, visual(0)).andReturn().getResponse().getStatus()).as(rota).isIn(404, 405);
        }
        // Mandar o visual junto com outra coisa também é recusado.
        for (String rota : new String[] {"/api/painel/atendimento", "/api/painel/clube"}) {
            painel.put(rota, Map.of("visual", visual(0))).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.codigo").value("REQUISICAO_INVALIDA"));
        }
        assertThat(ler(admin.get("/api/admin/hortos/" + horto.id()))).isEqualTo(antes);
    }

    /** Toda entrada em JSON recusa campo a mais, sem dizer qual foi. */
    @Test
    void campoAMaisERecusadoEmTodaEntrada() throws Exception {
        Navegador admin = admin();
        Horto horto = criarHorto(admin);
        Navegador painel = painel(horto);
        Set<String> semCorpo = Set.of("POST /api/acesso/sair", "POST /api/painel/midia",
                "POST /api/admin/hortos/{id}/midia", "POST /api/admin/hortos/{id}/senha",
                "POST /api/admin/hortos/{id}/dominio/verificar");
        Map<String, Navegador> grupos = Map.of("/api/admin", admin, "/api/painel", painel, "/api/acesso", painel,
                "/api/publico", em(horto.host()));
        Set<String> conferidas = new TreeSet<>();
        for (Map.Entry<String, Navegador> grupo : grupos.entrySet()) {
            for (String rota : rotas(grupo.getKey())) {
                if (rota.startsWith("GET") || rota.startsWith("DELETE") || semCorpo.contains(rota)) {
                    continue;
                }
                String[] partes = rota.split(" ");
                String caminho = partes[1].replace("{id}", String.valueOf(horto.id())).replace("{numero}", "1");
                String corpo = grupo.getValue()
                        .pedir(HttpMethod.valueOf(partes[0]), caminho, Map.of("campoSecreto", "valorSecreto"))
                        .andExpect(status().isBadRequest())
                        .andExpect(jsonPath("$.codigo").value("REQUISICAO_INVALIDA"))
                        .andReturn().getResponse().getContentAsString();
                assertThat(corpo).as(rota).doesNotContain("Secreto");
                conferidas.add(rota);
            }
        }
        assertThat(conferidas).contains("POST /api/acesso/entrar", "PUT /api/acesso/senha",
                "POST /api/publico/pedidos", "PUT /api/painel/clube", "POST /api/admin/hortos").hasSize(15);
    }

    private void pedir(Horto horto, long produto) throws Exception {
        Navegador site = em(horto.host());
        String primeira = ler(site.get("/api/publico/loja")).at("/datas/primeira").asString();
        site.post("/api/publico/pedidos", Map.of("chave", UUID.randomUUID(), "itens",
                List.of(Map.of("produtoId", produto, "quantidade", 1)), "dataDesejada", primeira, "periodo", "MANHA",
                "modalidade", "RETIRADA", "clube", Map.of("tamanho", "M", "ritmo", "SEMANAL", "vistoCentavos", 42840),
                "totalVistoCentavos", 64740)).andExpect(status().isCreated());
    }

    /** Como {@code PUT /api/painel/produtos/{id}}. */
    private Set<String> rotas(String prefixo) {
        Set<String> rotas = new TreeSet<>();
        mapeadas.getHandlerMethods().keySet().forEach(info -> info.getPatternValues().stream()
                .filter(caminho -> caminho.startsWith(prefixo + "/"))
                .forEach(caminho -> info.getMethodsCondition().getMethods()
                        .forEach(metodo -> rotas.add(metodo + " " + caminho))));
        return rotas;
    }

    private static List<String> proibidos(JsonNode no, String caminho) {
        List<String> achados = new ArrayList<>();
        if (no.isObject()) {
            for (Map.Entry<String, JsonNode> campo : no.properties()) {
                String aqui = caminho + "/" + campo.getKey();
                if (CAMPOS_PROIBIDOS.contains(campo.getKey().toLowerCase(Locale.ROOT))) {
                    achados.add(aqui);
                }
                achados.addAll(proibidos(campo.getValue(), aqui));
            }
        } else if (no.isArray()) {
            no.valueStream().forEach(item -> achados.addAll(proibidos(item, caminho + "[]")));
        } else if (no.isString() && (VALORES_PROIBIDOS.contains(no.asString())
                || no.asString().matches("(?i)#[0-9a-f]{3,8}"))) {
            achados.add(caminho);
        }
        return achados;
    }
}
