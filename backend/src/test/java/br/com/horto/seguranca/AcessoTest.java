package br.com.horto.seguranca;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import br.com.horto.comum.sessao.Papel;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.web.servlet.ResultActions;

@ExtendWith(OutputCaptureExtension.class)
class AcessoTest extends BaseApi {

    /** O nome próprio só vale no servidor de verdade: conferido em ServidorRealTest. */
    private static final String SESSAO = "SESSION";

    @Autowired
    private UsuarioRepositorio usuarios;

    @Autowired
    private AdministradorInicial administradorInicial;

    @Autowired
    private Senhas senhas;

    @Test
    void administradorInicialEntraENaoEhRecriado() throws Exception {
        admin().get("/api/acesso/eu").andExpect(status().isOk())
                .andExpect(jsonPath("$.papel").value("ADMIN"))
                .andExpect(jsonPath("$.email").value(ADMIN_EMAIL))
                .andExpect(jsonPath("$.trocarSenha").value(false))
                .andExpect(jsonPath("$.loja").isEmpty());
        String antes = usuarios.findByEmail(ADMIN_EMAIL).orElseThrow().senhaHash();
        administradorInicial.run(null);
        assertThat(usuarios.findByEmail(ADMIN_EMAIL).orElseThrow().senhaHash()).isEqualTo(antes);
        assertThat(jdbc.queryForObject("select count(*) from usuario where papel = 'ADMIN'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void contaDaLojaGravaELeComSenhaCodificada() throws Exception {
        Horto horto = criarHorto(admin());
        Usuario usuario = usuarios.findByLojaId(horto.id()).orElseThrow();
        assertThat(usuario.papel()).isEqualTo(Papel.LOJA);
        assertThat(usuario.trocarSenha()).isTrue();
        assertThat(usuario.senhaHash()).startsWith("$2").doesNotContain(horto.senha());
        assertThat(horto.senha()).matches("[A-HJ-NP-Za-km-z2-9]{16}");
    }

    @Test
    void semSessaoRecebe401JaComOCookieDeCsrf() throws Exception {
        Navegador painel = em("painel.localhost");
        painel.get("/api/acesso/eu").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.codigo").value("NAO_AUTENTICADO"))
                .andExpect(jsonPath("$.campos").isMap());
        assertThat(painel.cookie("XSRF-TOKEN")).isNotBlank();
        assertThat(painel.cookie(SESSAO)).isNull();
        painel.get("/api/painel/link").andExpect(status().isUnauthorized());
        painel.get("/midia/qualquer/grande").andExpect(status().isUnauthorized());
        em("admin.localhost").get("/api/admin/hortos").andExpect(status().isUnauthorized());
    }

    @Test
    void envioSemTokenEhRecusadoAteNoLogin() throws Exception {
        Map<String, String> dados = Map.of("email", ADMIN_EMAIL, "senha", ADMIN_SENHA);
        em("admin.localhost").post("/api/acesso/entrar", dados).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigo").value("CSRF_INVALIDO"));
        em("admin.localhost").post("/api/acesso/sair", null).andExpect(status().isForbidden());
    }

    @Test
    void loginTrocaSessaoETokenESairEncerra() throws Exception {
        Horto horto = criarHorto(admin());
        Navegador painel = visitante("painel.localhost");
        String tokenAntes = painel.cookie("XSRF-TOKEN");
        entrarCom(painel, horto.email().toUpperCase(), horto.senha()).andExpect(status().isOk())
                .andExpect(jsonPath("$.trocarSenha").value(true))
                .andExpect(jsonPath("$.loja.nome").value("Horto " + horto.slug()));
        String primeira = painel.cookie(SESSAO);
        assertThat(primeira).isNotBlank();
        assertThat(painel.cookie("XSRF-TOKEN")).isNotEqualTo(tokenAntes);
        Navegador copia = painel.copiarPara("painel.localhost");

        entrarCom(painel, horto.email(), horto.senha()).andExpect(status().isOk());
        assertThat(painel.cookie(SESSAO)).isNotEqualTo(primeira);
        copia.get("/api/acesso/eu").andExpect(status().isUnauthorized());

        painel.post("/api/acesso/sair", null).andExpect(status().isNoContent());
        painel.get("/api/acesso/eu").andExpect(status().isUnauthorized());
        painel.post("/api/acesso/sair", null).andExpect(status().isNoContent());
    }

    @Test
    void sessaoNaoGuardaEmail() throws Exception {
        Horto horto = criarHorto(admin());
        entrar("painel.localhost", horto.email(), horto.senha());
        long id = usuarios.findByLojaId(horto.id()).orElseThrow().id();
        assertThat(jdbc.queryForObject("select count(*) from SPRING_SESSION where PRINCIPAL_NAME = ?",
                Integer.class, "u" + id)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from SPRING_SESSION_ATTRIBUTES where instr("
                + "ATTRIBUTE_BYTES, ?) > 0", Integer.class, horto.email())).isZero();
    }

    @Test
    void cincoErrosBloqueiamIgualComOuSemConta() throws Exception {
        Horto horto = criarHorto(admin());
        for (String email : new String[] {horto.email(), "ninguem-" + UUID.randomUUID() + "@exemplo.com"}) {
            Navegador painel = visitante("painel.localhost");
            for (int i = 0; i < 5; i++) {
                entrarCom(painel, email, "senha-errada").andExpect(status().isUnauthorized())
                        .andExpect(jsonPath("$.codigo").value("CREDENCIAIS_INVALIDAS"))
                        .andExpect(jsonPath("$.mensagem").value("E-mail ou senha incorretos."));
            }
            entrarCom(painel, email, horto.senha()).andExpect(status().isTooManyRequests())
                    .andExpect(jsonPath("$.codigo").value("LOGIN_BLOQUEADO"))
                    .andExpect(header().exists("Retry-After"));
        }
        // Passados os 15 minutos, a contagem recomeça do zero.
        jdbc.update("update usuario set bloqueado_ate = utc_timestamp(6) - interval 1 second where email = ?",
                horto.email());
        entrarCom(visitante("painel.localhost"), horto.email(), "errada").andExpect(status().isUnauthorized());
        assertThat(usuarios.findByEmail(horto.email()).orElseThrow().tentativas()).isEqualTo(1);
        entrarCom(visitante("painel.localhost"), horto.email(), horto.senha()).andExpect(status().isOk());
        assertThat(usuarios.findByEmail(horto.email()).orElseThrow().tentativas()).isZero();
    }

    /** O banco ignora acentos e caracteres invisíveis na comparação; a resposta não pode mostrar isso. */
    @Test
    void emailParecidoNaoAchaAContaNemSomaNela() throws Exception {
        Horto horto = criarHorto(admin());
        String ninguem = "t" + UUID.randomUUID() + "@exemplo.com";
        for (String email : new String[] {horto.email(), ninguem}) {
            for (String parecido : new String[] {email.replaceFirst("t", "\u0163"), "t\u200b" + email.substring(1),
                    "t\u0001" + email.substring(1), "t\u0301" + email.substring(1)}) {
                Navegador painel = visitante("painel.localhost");
                for (int i = 0; i < 5; i++) {
                    entrarCom(painel, i % 2 == 0 ? parecido : parecido.toUpperCase(), horto.senha())
                            .andExpect(status().isUnauthorized())
                            .andExpect(jsonPath("$.codigo").value("CREDENCIAIS_INVALIDAS"));
                }
                entrarCom(painel, parecido, horto.senha()).andExpect(status().isTooManyRequests())
                        .andExpect(jsonPath("$.codigo").value("LOGIN_BLOQUEADO"));
            }
        }
        assertThat(usuarios.findByEmail(horto.email()).orElseThrow().tentativas()).isZero();
        entrarCom(visitante("painel.localhost"), " " + horto.email().toUpperCase() + " ", horto.senha())
                .andExpect(status().isOk());
    }

    @Test
    void trintaTentativasPorIp() throws Exception {
        Navegador painel = visitante("painel.localhost").comIp("2001:db8:1:2::1");
        for (int i = 0; i < 30; i++) {
            entrarCom(painel, UUID.randomUUID() + "@exemplo.com", "x").andExpect(status().isUnauthorized());
        }
        painel.comIp("2001:db8:1:2:ffff::9");
        entrarCom(painel, UUID.randomUUID() + "@exemplo.com", "x").andExpect(status().isTooManyRequests());
        painel.comIp("2001:db8:1:3::1");
        entrarCom(painel, UUID.randomUUID() + "@exemplo.com", "x").andExpect(status().isUnauthorized());
    }

    @Test
    void contaNoEnderecoErradoEhErroComum() throws Exception {
        Horto horto = criarHorto(admin());
        entrarCom(visitante("admin.localhost"), horto.email(), horto.senha()).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.codigo").value("CREDENCIAIS_INVALIDAS"));
        assertThat(usuarios.findByEmail(horto.email()).orElseThrow().tentativas()).isEqualTo(1);
        entrarCom(visitante("painel.localhost"), ADMIN_EMAIL, ADMIN_SENHA).andExpect(status().isUnauthorized());
    }

    @Test
    void camposVaziosTemMensagem() throws Exception {
        entrarCom(visitante("painel.localhost"), " ", "").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.email").value("Escreva o seu e-mail."))
                .andExpect(jsonPath("$.campos.senha").value("Escreva a sua senha."));
    }

    @Test
    void primeiroAcessoObrigaATrocarASenha() throws Exception {
        Horto horto = criarHorto(admin());
        Navegador painel = entrar("painel.localhost", horto.email(), horto.senha());
        painel.get("/api/painel/link").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigo").value("TROCAR_SENHA"));
        painel.get("/midia/x/grande").andExpect(status().isForbidden());

        trocar(painel, "errada-mesmo", "senha-nova-boa").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.senhaAtual").value("A senha provisória não confere."));
        assertThat(usuarios.findByEmail(horto.email()).orElseThrow().tentativas()).isEqualTo(1);
        trocar(painel, horto.senha(), "curta").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.senhaNova").value("Use pelo menos 10 caracteres."));
        trocar(painel, horto.senha(), "ç".repeat(37)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.senhaNova").value("Essa senha é longa demais. Use uma menor."));
        trocar(painel, horto.senha(), horto.senha()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.senhaNova").value("Escolha uma senha diferente da atual."));

        Navegador outro = entrar("painel.localhost", horto.email(), horto.senha());
        String nova = senhaNova(horto);
        trocar(painel, horto.senha(), nova).andExpect(status().isOk())
                .andExpect(jsonPath("$.trocarSenha").value(false));
        painel.get("/api/painel/link").andExpect(status().isOk());
        outro.get("/api/acesso/eu").andExpect(status().isUnauthorized());
        entrarCom(visitante("painel.localhost"), horto.email(), horto.senha()).andExpect(status().isUnauthorized());
        trocar(painel, "errada-mesmo", nova + "2").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.senhaAtual").value("A senha atual não confere."));
    }

    @Test
    void senhaMaiorQue72BytesNuncaConfere() {
        String base = "a".repeat(72);
        assertThat(senhas.confere(base, senhas.codificar(base))).isTrue();
        assertThat(senhas.confere(base + "b", senhas.codificar(base))).isFalse();
    }

    @Test
    void novaSenhaProvisoriaEncerraSessoesEZeraBloqueio() throws Exception {
        Navegador admin = admin();
        Horto horto = criarHorto(admin);
        Navegador painel = painel(horto);
        jdbc.update("update usuario set tentativas = 5, bloqueado_ate = utc_timestamp(6) + interval 15 minute "
                + "where email = ?", horto.email());
        String nova = ler(admin.post("/api/admin/hortos/" + horto.id() + "/senha", null)
                .andExpect(status().isOk())).at("/senhaProvisoria").asString();
        painel.get("/api/painel/link").andExpect(status().isUnauthorized());
        entrar("painel.localhost", horto.email(), nova).get("/api/painel/link").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigo").value("TROCAR_SENHA"));
    }

    @Test
    void nadaSensivelNoLog(CapturedOutput saida) throws Exception {
        Navegador admin = admin();
        Horto horto = criarHorto(admin);
        Navegador painel = visitante("painel.localhost").comIp("203.0.113.77");
        entrarCom(painel, horto.email(), "senha-digitada-errada");
        entrarCom(painel, horto.email(), horto.senha());
        trocar(painel, horto.senha(), senhaNova(horto));
        Map<String, Object> repetido = novoHorto();
        repetido.put("email", horto.email());
        admin.post("/api/admin/hortos", repetido).andExpect(status().isBadRequest());
        painel.post("/api/acesso/entrar", "{\"email\":\"" + horto.email() + "\",\"senha\":")
                .andExpect(status().isBadRequest());
        assertThat(saida.getAll()).doesNotContain(horto.senha(), horto.email(), "senha-digitada-errada",
                "203.0.113.77", ADMIN_SENHA, "Using generated security password", "90000-0001", "900000001");
    }

    private static ResultActions entrarCom(Navegador navegador, String email, String senha) throws Exception {
        return navegador.post("/api/acesso/entrar", Map.of("email", email, "senha", senha));
    }

    private static ResultActions trocar(Navegador navegador, String atual, String nova) throws Exception {
        return navegador.put("/api/acesso/senha", Map.of("senhaAtual", atual, "senhaNova", nova));
    }
}
