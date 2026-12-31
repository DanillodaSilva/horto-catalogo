package br.com.horto.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.horto.comum.BaseApi;
import br.com.horto.comum.Navegador;
import br.com.horto.endereco.RespostaDns;
import br.com.horto.midia.ImagensDeTeste;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.test.web.servlet.ResultActions;

class HortosTest extends BaseApi {

    private static final String HORTOS = "/api/admin/hortos";

    private Navegador admin;

    @BeforeEach
    void entrarComoAdmin() throws Exception {
        admin = admin();
    }

    @Test
    void hortoNovoNasceProntoEApareceNaLista() throws Exception {
        Horto horto = criarHorto(admin, Map.of("nome", "  Flor de Exemplo  ", "cidade", " "));
        admin.get(HORTOS + "/" + horto.id()).andExpect(status().isOk())
                .andExpect(jsonPath("$.nome").value("Flor de Exemplo"))
                .andExpect(jsonPath("$.cidade").isEmpty())
                .andExpect(jsonPath("$.whatsapp").value("5500900000001"))
                .andExpect(jsonPath("$.status").value("ATIVA"))
                .andExpect(jsonPath("$.versao").value(0))
                .andExpect(jsonPath("$.enderecoIncluso").value("http://" + horto.host() + ":5181"))
                .andExpect(jsonPath("$.endereco").value("http://" + horto.host() + ":5181"))
                .andExpect(jsonPath("$.diasSemana.length()").value(6))
                .andExpect(jsonPath("$.visual.frase").value("Dê flores que ninguém esquece"))
                .andExpect(jsonPath("$.visual.letra").value("ITALIANA"))
                .andExpect(jsonPath("$.visual.cores.abertura").value("#2c3a22"))
                .andExpect(jsonPath("$.visual.cores.fundo").value("#faf5e6"))
                .andExpect(jsonPath("$.visual.versao").value(0))
                .andExpect(jsonPath("$.dominio").isEmpty())
                .andExpect(jsonPath("$.produtosPrevia").isArray())
                .andExpect(jsonPath("$.senhaProvisoria").doesNotExist());
        admin.get(HORTOS).andExpect(status().isOk())
                .andExpect(jsonPath("$.hortos[*].slug").value(hasItem(horto.slug())))
                .andExpect(jsonPath("$.hortos[?(@.id == " + horto.id() + ")].produtos").value(0))
                .andExpect(jsonPath("$.hortos[0].visual.versao").doesNotExist())
                .andExpect(jsonPath("$.resumo.noAr").isNumber());
    }

    @Test
    void enderecoEEmailRepetidosMarcamOCampoESemRestos() throws Exception {
        Horto horto = criarHorto(admin);
        Map<String, Object> novo = novoHorto();
        novo.put("slug", horto.slug());
        admin.post(HORTOS, novo).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.slug").value("Este endereço já está em uso. Escolha outro."));
        novo = novoHorto();
        novo.put("email", horto.email().toUpperCase());
        admin.post(HORTOS, novo).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.email").value("Outro horto já usa este e-mail."));
        // A loja foi desfeita junto: o mesmo endereço continua livre.
        novo.put("email", novo.get("slug") + "@exemplo.com");
        admin.post(HORTOS, novo).andExpect(status().isCreated());
    }

    @ParameterizedTest
    @CsvSource({"slug,ab,Use pelo menos 3 letras ou números.",
            "slug,Flor-A,'Use até 40 letras minúsculas ou números, sem acento nem espaço.'",
            "slug,painel,Este endereço é reservado pelo sistema. Escolha outro.",
            "nome,' ',Escreva o nome do horto.", "whatsapp,9999,Coloque o número com DDD.",
            "whatsapp,'',Coloque o número com DDD.", "email,sem-arroba,Coloque um e-mail válido.",
            "email,'a@b',Coloque um e-mail válido.", "modelo,,Escolha o modelo da página."})
    void campoInvalidoTemMensagem(String campo, String valor, String mensagem) throws Exception {
        Map<String, Object> novo = novoHorto();
        novo.put(campo, valor);
        admin.post(HORTOS, novo).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("VALIDACAO"))
                .andExpect(jsonPath("$.campos." + campo).value(mensagem));
    }

    @Test
    void dadosMudamComVersao() throws Exception {
        Horto horto = criarHorto(admin);
        Horto outro = criarHorto(admin);
        Map<String, Object> dados = new HashMap<>(Map.of("nome", "Novo nome", "cidade", "Vila",
                "whatsapp", "0090000002", "email", "novo-" + horto.email(), "versao", 0));
        admin.put(HORTOS + "/" + horto.id(), dados).andExpect(status().isOk())
                .andExpect(jsonPath("$.versao").value(1))
                .andExpect(jsonPath("$.whatsapp").value("550090000002"))
                .andExpect(jsonPath("$.email").value("novo-" + horto.email()));
        admin.put(HORTOS + "/" + horto.id(), dados).andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("VERSAO_DESATUALIZADA"));
        dados.put("versao", 1);
        dados.put("nome", "Não deve ficar");
        dados.put("email", outro.email());
        admin.put(HORTOS + "/" + horto.id(), dados).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.email").value("Outro horto já usa este e-mail."));
        admin.get(HORTOS + "/" + horto.id()).andExpect(jsonPath("$.nome").value("Novo nome"));
        dados.remove("versao");
        admin.put(HORTOS + "/" + horto.id(), dados).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.versao").exists());
    }

    @Test
    void visualSalvaESoAceitaAVersaoAtual() throws Exception {
        Horto horto = criarHorto(admin);
        Map<String, Object> visual = visual(0);
        visual.put("sobre", "Primeira linha\r\nSegunda linha");
        salvarVisual(horto, visual).andExpect(status().isOk())
                .andExpect(jsonPath("$.versao").value(1))
                .andExpect(jsonPath("$.modelo").value("CORES"))
                .andExpect(jsonPath("$.sobre").value("Primeira linha\nSegunda linha"))
                .andExpect(jsonPath("$.apoio").isEmpty());
        salvarVisual(horto, visual).andExpect(status().isConflict());
        admin.get(HORTOS + "/" + horto.id()).andExpect(jsonPath("$.versao").value(0))
                .andExpect(jsonPath("$.visual.versao").value(1));
    }

    @Test
    void visualRecusaCorContrasteLetraEModelo() throws Exception {
        Horto horto = criarHorto(admin);
        for (String cor : new String[] {"red", "#fff", "#12345g", "url(http://x)", "#123456;",
                // O MySQL cortaria a quebra e aceitaria a cor.
                "#123456\n", "#123456\r\n", "\n#123456", "#12345\n"}) {
            salvarVisual(horto, com(visual(0), "cores", comCor("faixa", cor))).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.campos['cores.faixa']").value("Escolha uma cor válida."));
        }
        salvarVisual(horto, com(visual(0), "cores", comCor("texto", "#f0ead8"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos['cores.texto']").exists());
        salvarVisual(horto, com(visual(0), "cores", comCor("preco", "#eeeeee"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos['cores.preco']").value("Esta cor deixa o texto difícil de ler."));
        salvarVisual(horto, com(visual(0), "cores", comCor("botao", "#808080"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos['cores.botao']").exists());
        Map<String, String> semAbertura = new LinkedHashMap<>(JARDIM);
        semAbertura.remove("abertura");
        salvarVisual(horto, com(visual(0), "cores", semAbertura)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos['cores.abertura']").value("Escolha uma cor válida."));
        for (Object fora : new Object[] {"COMIC", 0, "gilda", "CAPA", "VITRINE", "REVISTA"}) {
            salvarVisual(horto, com(visual(0), "letra", fora)).andExpect(status().isBadRequest());
            salvarVisual(horto, com(visual(0), "modelo", fora)).andExpect(status().isBadRequest());
        }
        salvarVisual(horto, com(visual(0), "cantos", 27)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.cantos").exists());
        salvarVisual(horto, com(visual(0), "frase", " ")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.frase").value("Escreva uma frase de abertura."));
        salvarVisual(horto, com(visual(0), "apoio", "a\u0000b")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.apoio").exists());
        admin.get(HORTOS + "/" + horto.id()).andExpect(jsonPath("$.visual.versao").value(0));
    }

    /** Cada estilo nasce com o que é dele, e o painel recebe só a marcação que o formulário mostra. */
    @ParameterizedTest
    @CsvSource(nullValues = "-", value = {"PETALA,ITALIANA,18,OCASIOES", "MATA,QUICKSAND,26,LUZ",
            "CORES,GILDA,18,COR", "TRACO,POIRET,26,-", "NOITE,TILTNEON,10,-", "RODA,SHRIKHAND,26,-"})
    void osSeisEstilosTemPadraoECampoExtra(String modelo, String letra, int cantos, String extra) throws Exception {
        Horto horto = criarHorto(admin, Map.of("modelo", modelo));
        admin.get(HORTOS + "/" + horto.id()).andExpect(jsonPath("$.visual.modelo").value(modelo))
                .andExpect(jsonPath("$.visual.letra").value(letra))
                .andExpect(jsonPath("$.visual.cantos").value(cantos))
                .andExpect(jsonPath("$.visual.frase").isNotEmpty())
                .andExpect(jsonPath("$.visual.apoio").isNotEmpty());
        assertThat(ler(painel(horto).get("/api/painel/produtos")).get("campoExtra").asString(null)).isEqualTo(extra);
        salvarVisual(horto, com(com(visual(0), "modelo", modelo), "letra", letra)).andExpect(status().isOk())
                .andExpect(jsonPath("$.modelo").value(modelo)).andExpect(jsonPath("$.letra").value(letra));
    }

    @Test
    void fotoDeOutroHortoOuDeOutroTipoNaoEntraNoVisual() throws Exception {
        Horto horto = criarHorto(admin);
        Horto outro = criarHorto(admin);
        String capa = enviar(horto, "CAPA");
        String alheia = enviar(outro, "CAPA");
        salvarVisual(horto, com(visual(0), "capaId", alheia)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.capaId").exists());
        salvarVisual(horto, com(visual(0), "logoId", capa)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.logoId").exists());
        salvarVisual(horto, com(visual(0), "capaId", capa)).andExpect(status().isOk());
        assertThat(em(horto.host()).get("/").andReturn().getResponse().getContentAsString())
                .contains("property=\"og:image\" content=\"http://" + horto.host() + ":5181/midia/" + capa
                        + "/grande\"");
        admin.enviarFoto(HORTOS + "/" + horto.id() + "/midia?tipo=PRODUTO", ImagensDeTeste.jpeg(9, 9))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.campos.tipo").exists());
        admin.enviarFoto(HORTOS + "/999999999/midia?tipo=CAPA", ImagensDeTeste.jpeg(9, 9))
                .andExpect(status().isNotFound());
    }

    @Test
    void dominioRepetidoProibidoOuSemFormato() throws Exception {
        Horto horto = criarHorto(admin);
        Horto outro = criarHorto(admin);
        String dominio = horto.slug() + ".exemplo.com";
        definirDominio(horto, "https://www." + dominio.toUpperCase() + "/loja").andExpect(status().isOk())
                .andExpect(jsonPath("$.dominio.dominio").value(dominio))
                .andExpect(jsonPath("$.dominio.status").value("PENDENTE"))
                .andExpect(jsonPath("$.dominio.registros[0].valor").value("127.0.0.1"))
                .andExpect(jsonPath("$.dominio.registros[1].nome").value("www." + dominio))
                .andExpect(jsonPath("$.endereco").value("http://" + horto.host() + ":5181"))
                .andExpect(jsonPath("$.verificacao").isEmpty());
        definirDominio(outro, dominio).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.dominio").value("Outro horto já usa este domínio."));
        definirDominio(outro, "loja.localhost").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.dominio").value(
                        "Este endereço não pode ser usado. Escreva o domínio do horto."));
        definirDominio(outro, "192.0.2.1").andExpect(status().isBadRequest());
        definirDominio(outro, "sem formato").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.dominio").value("Escreva como hortodoexemplo.com.br."));
        admin.post(HORTOS + "/" + outro.id() + "/dominio/verificar", null).andExpect(status().isNotFound());
    }

    @Test
    void verificacaoSoAtivaComODnsExato() throws Exception {
        Horto horto = criarHorto(admin);
        definirDominio(horto, horto.slug() + ".exemplo.com");
        verificar(horto, RespostaDns.SEM_RESPOSTA, "SEM_RESPOSTA", "PENDENTE");
        verificar(horto, dns(List.of(), List.of()), "SEM_REGISTRO", "PENDENTE");
        verificar(horto, dns(List.of("192.0.2.9"), List.of()), "OUTRO_DESTINO", "PENDENTE");
        verificar(horto, dns(List.of("127.0.0.1", "192.0.2.9"), List.of()), "OUTRO_DESTINO", "PENDENTE");
        verificar(horto, dns(List.of("127.0.0.1"), List.of("2001:db8::1")), "OUTRO_DESTINO", "PENDENTE");
        verificar(horto, dns(List.of("127.0.0.1"), List.of()), "ATIVO", "ATIVO");
        // Ativo nunca é rebaixado por uma consulta ruim.
        verificar(horto, RespostaDns.SEM_RESPOSTA, "SEM_RESPOSTA", "ATIVO");
        verificar(horto, dns(List.of("192.0.2.9"), List.of()), "OUTRO_DESTINO", "ATIVO");
        definirDominio(horto, "outro-" + horto.slug() + ".exemplo.com")
                .andExpect(jsonPath("$.dominio.status").value("PENDENTE"))
                .andExpect(jsonPath("$.dominio.verificadoEm").isEmpty())
                .andExpect(jsonPath("$.endereco").value("http://" + horto.host() + ":5181"));
    }

    @Test
    void hortoInexistenteDa404EmTodaRota() throws Exception {
        String rota = HORTOS + "/999999999";
        admin.get(rota).andExpect(status().isNotFound());
        admin.put(rota, Map.of("nome", "A", "whatsapp", "00900000001", "email", "a@exemplo.com", "versao", 0))
                .andExpect(status().isNotFound());
        admin.put(rota + "/visual", visual(0)).andExpect(status().isNotFound());
        admin.put(rota + "/dominio", Map.of("dominio", "x.exemplo.com")).andExpect(status().isNotFound());
        admin.delete(rota + "/dominio").andExpect(status().isNotFound());
        admin.post(rota + "/senha", null).andExpect(status().isNotFound());
        admin.put(rota + "/status", Map.of("status", "PAUSADA")).andExpect(status().isNotFound());
        admin.get(HORTOS + "/abc").andExpect(status().isNotFound());
        admin.delete(rota).andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.codigo").value("METODO_NAO_PERMITIDO"));
    }

    @Test
    void linkDoPainelSaiDaSessao() throws Exception {
        Horto a = criarHorto(admin);
        Horto b = criarHorto(admin);
        painel(a).get("/api/painel/link?lojaId=" + b.id()).andExpect(status().isOk())
                .andExpect(jsonPath("$.endereco").value("http://" + a.host() + ":5181"))
                .andExpect(jsonPath("$.nome").value("Horto " + a.slug()))
                .andExpect(jsonPath("$.length()").value(4))
                .andExpect(jsonPath("$.fotos").isArray());
    }

    @Test
    void corpoGrandeOuIlegivelEhRecusado() throws Exception {
        Map<String, Object> novo = novoHorto();
        novo.put("nome", "a".repeat(33_000));
        admin.post(HORTOS, novo).andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.codigo").value("CORPO_GRANDE"));
        admin.post(HORTOS, "{nao é json").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigo").value("REQUISICAO_INVALIDA"));
    }

    private void verificar(Horto horto, RespostaDns resposta, String situacao, String estado) throws Exception {
        when(dns.consultar(anyString())).thenReturn(resposta);
        admin.post(HORTOS + "/" + horto.id() + "/dominio/verificar", null).andExpect(status().isOk())
                .andExpect(jsonPath("$.verificacao.situacao").value(situacao))
                .andExpect(jsonPath("$.dominio.status").value(estado));
    }

    private static RespostaDns dns(List<String> a, List<String> aaaa) {
        return new RespostaDns(true, a, aaaa);
    }

    private ResultActions definirDominio(Horto horto, String dominio)
            throws Exception {
        return admin.put(HORTOS + "/" + horto.id() + "/dominio", Map.of("dominio", dominio));
    }

    private ResultActions salvarVisual(Horto horto, Map<String, Object> visual)
            throws Exception {
        return admin.put(HORTOS + "/" + horto.id() + "/visual", visual);
    }

    private String enviar(Horto horto, String tipo) throws Exception {
        return ler(admin.enviarFoto(HORTOS + "/" + horto.id() + "/midia?tipo=" + tipo,
                ImagensDeTeste.jpeg(80, 80)).andExpect(status().isCreated())).at("/id").asString();
    }

    private static Map<String, Object> com(Map<String, Object> base, String campo, Object valor) {
        base.put(campo, valor);
        return base;
    }

    private static Map<String, String> comCor(String nome, String cor) {
        Map<String, String> cores = new LinkedHashMap<>(JARDIM);
        cores.put(nome, cor);
        return cores;
    }
}
