package br.com.horto.comum;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.BaseIntegracao;
import br.com.horto.endereco.ConsultaDns;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Testes pela API, com um horto novo e único por teste. O DNS nunca sai do computador. */
public abstract class BaseApi extends BaseIntegracao {

    protected static final Map<String, String> JARDIM = Map.of("fundo", "#faf5e6", "papel", "#fffdf6",
            "faixa", "#e1ebd3", "botao", "#c3d8ae", "preco", "#4d693b", "texto", "#463729", "contorno", "#b58e62");

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected JsonMapper json;

    @Autowired
    protected JdbcTemplate jdbc;

    @MockitoBean
    protected ConsultaDns dns;

    protected record Horto(long id, String slug, String email, String senha) {
        public String host() {
            return slug + ".localhost";
        }
    }

    protected Navegador em(String host) {
        return new Navegador(mvc, json, host);
    }

    /** Sem entrar, mas já com o cookie de CSRF. */
    protected Navegador visitante(String host) throws Exception {
        Navegador navegador = em(host);
        navegador.get("/api/acesso/eu");
        return navegador;
    }

    protected Navegador entrar(String host, String email, String senha) throws Exception {
        Navegador navegador = visitante(host);
        navegador.post("/api/acesso/entrar", Map.of("email", email, "senha", senha)).andExpect(status().isOk());
        return navegador;
    }

    protected Navegador admin() throws Exception {
        return entrar("admin.localhost", ADMIN_EMAIL, ADMIN_SENHA);
    }

    protected Horto criarHorto(Navegador admin) throws Exception {
        return criarHorto(admin, Map.of());
    }

    protected Horto criarHorto(Navegador admin, Map<String, Object> mudancas) throws Exception {
        Map<String, Object> novo = novoHorto();
        novo.putAll(mudancas);
        JsonNode criado = ler(admin.post("/api/admin/hortos", novo).andExpect(status().isCreated()));
        return new Horto(criado.at("/horto/id").asLong(), criado.at("/horto/slug").asString(),
                criado.at("/horto/email").asString(), criado.at("/senhaProvisoria").asString());
    }

    protected static Map<String, Object> novoHorto() {
        String slug = "t" + UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        Map<String, Object> novo = new LinkedHashMap<>();
        novo.put("nome", "Horto " + slug);
        novo.put("cidade", "Centro");
        novo.put("whatsapp", "(00) 90000-0001");
        novo.put("email", slug + "@exemplo.com");
        novo.put("slug", slug);
        novo.put("modelo", "CAPA");
        novo.put("cores", JARDIM);
        return novo;
    }

    /** Já com a senha provisória trocada. */
    protected Navegador painel(Horto horto) throws Exception {
        Navegador painel = entrar("painel.localhost", horto.email(), horto.senha());
        painel.put("/api/acesso/senha", Map.of("senhaAtual", horto.senha(), "senhaNova", senhaNova(horto)))
                .andExpect(status().isOk());
        return painel;
    }

    protected static String senhaNova(Horto horto) {
        return horto.senha() + "-nova";
    }

    protected static Map<String, Object> visual(int versao) {
        Map<String, Object> visual = new LinkedHashMap<>();
        visual.put("modelo", "VITRINE");
        visual.put("cores", JARDIM);
        visual.put("letra", "ITALIANA");
        visual.put("cantos", 20);
        visual.put("capaId", null);
        visual.put("logoId", null);
        visual.put("frase", "Flores do dia");
        visual.put("apoio", null);
        visual.put("sobre", null);
        visual.put("versao", versao);
        return visual;
    }

    protected JsonNode ler(ResultActions resposta) throws Exception {
        return json.readTree(resposta.andReturn().getResponse().getContentAsByteArray());
    }
}
