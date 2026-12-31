package br.com.horto.banco;

import static br.com.horto.banco.MigrationsTest.recusa;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import br.com.horto.BaseIntegracao;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.SQLException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.springframework.transaction.annotation.Transactional;

/**
 * V8: planos e mensalidade. A migration roda uma vez sobre um banco da V7 com dados ("antigo"); as restrições são
 * conferidas no banco dos testes, e cada teste desfaz o que gravou.
 */
@Transactional
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PlanosMigrationTest extends BaseIntegracao {

    private static final String V8 = "db/migration/V8__planos_e_mensalidade.sql";
    private static final String PEGAR = "UPDATE trava_tarefa SET dono = ?, ate = ? WHERE nome = 'emails' AND ate <= ?";
    private static final String SOLTAR = "UPDATE trava_tarefa SET ate = ? WHERE nome = 'emails' AND dono = ?";

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private Environment ambiente;

    private DataSource antigo;
    private Map<String, List<Map<String, Object>>> antes;
    private Map<String, List<Map<String, Object>>> depois;

    @BeforeAll
    void migrarBancoComDados() {
        var banco = MigrationsTest.outroBanco(ambiente, "antes_da_v8");
        antigo = banco;
        var v7 = new JdbcTemplate(banco);
        Flyway.configure().dataSource(banco).locations("classpath:db/migration").target("7").load().migrate();
        v7.update("INSERT INTO loja (id, slug, nome, whatsapp, status, versao, criada_em) VALUES "
                + "(1, 'loja1', 'Loja 1', '5500900000009', 'ATIVA', 4, '2026-12-01 10:00:00.123456'), "
                + "(2, 'loja2', 'Loja 2', '5500900000009', 'PAUSADA', 0, '2026-12-30 10:00:00')");
        v7.update("INSERT INTO usuario (loja_id, papel, email, senha_hash, trocar_senha) "
                + "VALUES (1, 'LOJA', 'dono@exemplo.com', 'sem-senha', FALSE)");
        v7.update("INSERT INTO produto (loja_id, nome, categoria, preco_centavos, criado_em) "
                + "VALUES (1, 'Rosas', 'BUQUES', 18900, UTC_TIMESTAMP(6))");
        v7.update("INSERT INTO pedido (loja_id, numero, chave, total_centavos, data_desejada, modalidade, criado_em, "
                + "status_em) VALUES (1, 7, UUID(), 18900, '2027-01-12', 'RETIRADA', UTC_TIMESTAMP(6), "
                + "UTC_TIMESTAMP(6))");
        List<String> tabelas = v7.queryForList("SELECT table_name FROM information_schema.tables "
                + "WHERE table_schema = DATABASE() AND table_name <> 'flyway_schema_history'", String.class);
        antes = conteudo(v7, tabelas);

        // Hoje, para a migration inteira, é 30/12/2026 às 12:00 UTC.
        Flyway.configure().dataSource(banco).locations("classpath:db/migration").target("8")
                .initSql("SET timestamp = " + Instant.parse("2026-12-30T12:00:00Z").getEpochSecond()).load().migrate();
        depois = conteudo(v7, tabelas);
        depois.put("assinatura", v7.queryForList("SELECT loja_id, plano, preco_centavos, status, "
                + "CAST(cortesia_ate AS CHAR) AS ate, CAST(proximo_vencimento AS CHAR) AS vence, mp_assinatura_id "
                + "FROM assinatura ORDER BY loja_id"));
    }

    @Test
    void hortosExistentesGanhamBasicoComCortesia() {
        assertThat(depois.get("assinatura")).hasSize(2).allSatisfy(linha -> {
            assertThat(linha).containsEntry("plano", "BASICO").containsEntry("preco_centavos", 9900L)
                    .containsEntry("status", "CORTESIA").containsEntry("ate", "2027-01-31")
                    .containsEntry("vence", "2027-02-01").containsEntry("mp_assinatura_id", null);
        });
        assertThat(depois.get("assinatura")).extracting(linha -> linha.get("loja_id")).containsExactly(1L, 2L);
    }

    @Test
    void nadaDoQueExistiaMuda() {
        assertThat(antes.get("loja")).hasSize(2);
        assertThat(antes.get("pedido")).hasSize(1);
        depois.get("loja").forEach(loja -> assertThat(loja).containsEntry("fechada_em", null));
        antes.forEach((tabela, linhas) -> {
            assertThat(depois.get(tabela)).as(tabela).hasSameSizeAs(linhas);
            for (int i = 0; i < linhas.size(); i++) {
                assertThat(depois.get(tabela).get(i)).as(tabela).containsAllEntriesOf(linhas.get(i));
            }
        });
    }

    @Test
    void planosETravasComecamComOsValoresCombinados() {
        var banco = new JdbcTemplate(antigo);

        assertThat(banco.queryForList("SELECT CONCAT(codigo, ' ', preco_centavos) FROM plano ORDER BY codigo",
                String.class)).containsExactly("BASICO 9900", "VENDAS 19900", "COMPLETO 34900");
        assertThat(banco.queryForList("SELECT nome FROM trava_tarefa", String.class))
                .containsExactlyInAnyOrder("mensalidade", "conferencia-mp", "avisos-mp", "emails");
    }

    /** Executa o comando tirado do próprio arquivo da V8, com o relógio da sessão parado em cada data. */
    @ParameterizedTest
    @CsvSource({
        "2027-01-05T12:00:00Z, 2027-02-03, 2027-02-04", // exemplo do contrato
        "2027-01-05T02:59:59Z, 2027-02-02, 2027-02-03", // em São Paulo ainda é dia 4
        "2027-01-05T03:00:00Z, 2027-02-03, 2027-02-04",
        "2027-01-29T12:00:00Z, 2027-02-27, 2027-02-28", // dia 28 fica como está
        "2028-01-30T12:00:00Z, 2028-02-29, 2028-03-01", // 29 de fevereiro
        "2026-12-30T12:00:00Z, 2027-01-31, 2027-02-01", // 29
        "2026-12-31T12:00:00Z, 2027-01-31, 2027-02-01", // 30
        "2027-01-01T12:00:00Z, 2027-01-31, 2027-02-01", // 31
        "2027-03-30T12:00:00Z, 2027-04-30, 2027-05-01", // 29, em mês de 30 dias
        "2027-11-28T12:00:00Z, 2027-12-27, 2027-12-28",
        "2027-11-29T12:00:00Z, 2027-12-31, 2028-01-01", // vira o ano
        "2027-12-01T12:00:00Z, 2027-12-31, 2028-01-01"
    })
    void vencimentoDepoisDoDia28PassaParaODia1(Instant agora, String cortesia, String vencimento)
            throws IOException, SQLException {
        String arquivo = new ClassPathResource(V8).getContentAsString(StandardCharsets.UTF_8);
        String comando = arquivo.substring(arquivo.indexOf("INSERT INTO assinatura"));
        try (Connection conexao = antigo.getConnection()) {
            conexao.setAutoCommit(false);
            var sessao = new JdbcTemplate(new SingleConnectionDataSource(conexao, true));
            sessao.execute("SET timestamp = " + agora.getEpochSecond());
            sessao.update("DELETE FROM cobranca");
            sessao.update("DELETE FROM assinatura");

            sessao.update(comando);

            assertThat(sessao.queryForList("SELECT CONCAT(cortesia_ate, ' ', proximo_vencimento) FROM assinatura "
                    + "WHERE loja_id <= 2", String.class)).hasSize(2).containsOnly(cortesia + " " + vencimento);
            conexao.rollback();
        }
    }

    /** O Flyway da versão 1.0 só conhece até a V7: não reclama da V8 nem aplica nada. */
    @Test
    void versaoAnteriorAceitaOBancoNaV8(@TempDir Path pasta) throws IOException {
        for (var arquivo : new PathMatchingResourcePatternResolver()
                .getResources("classpath:db/migration/V[1-7]__*.sql")) {
            Files.write(pasta.resolve(arquivo.getFilename()), arquivo.getContentAsByteArray());
        }
        var flyway = Flyway.configure().dataSource(antigo).locations("filesystem:" + pasta).load();

        assertThat(flyway.info().all()).hasSize(8);
        assertThat(flyway.migrate().migrationsExecuted).isZero();
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '"', value = {
        "proximo_vencimento = '2027-03-29' | ck_assinatura_dia",
        "proximo_vencimento = '2027-03-31' | ck_assinatura_dia",
        "preco_centavos = 99 | ck_assinatura_preco",
        "preco_centavos = 1000001 | ck_assinatura_preco",
        "cortesia_ate = NULL | ck_assinatura_cortesia",
        "cortesia_ate = '2027-02-04' | ck_assinatura_cortesia",
        "cortesia_ate = '2027-02-05' | ck_assinatura_cortesia",
        "status = 'EM_DIA', cortesia_ate = '2027-02-04' | ck_assinatura_cortesia",
        "mp_assinatura_id = 'a' | ck_assinatura_mp",
        "mp_situacao = 'PENDENTE' | ck_assinatura_mp",
        "mp_valor_centavos = 9900 | ck_assinatura_mp",
        "mp_assinatura_id = 'a', mp_situacao = 'PENDENTE' | ck_assinatura_mp",
        "mp_assinatura_id = 'a', mp_valor_centavos = 9900 | ck_assinatura_mp",
        "mp_situacao = 'PENDENTE', mp_valor_centavos = 9900 | ck_assinatura_mp"
    })
    void recusaAssinaturaInvalida(String mudanca, String restricao) {
        long loja = novaAssinatura();

        recusa(restricao, () -> mudar("assinatura", mudanca, loja));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '"', value = {
        "preco_centavos = 100, proximo_vencimento = '2027-02-28'",
        "preco_centavos = 1000000, status = 'EM_DIA', cortesia_ate = NULL",
        "mp_assinatura_id = 'a', mp_situacao = 'PENDENTE', mp_valor_centavos = 9900"
    })
    void aceitaAssinaturaValida(String mudanca) {
        long loja = novaAssinatura();

        assertThatCode(() -> mudar("assinatura", mudanca, loja)).doesNotThrowAnyException();
    }

    @Test
    void assinaturaEUnicaPorLojaENoMercadoPago() {
        String mp = "mp_assinatura_id = 'igual', mp_situacao = 'PENDENTE', mp_valor_centavos = 9900";
        long loja = novaAssinatura();
        long outra = novaAssinatura();
        mudar("assinatura", mp, loja);

        recusa("uk_assinatura_mp", () -> mudar("assinatura", mp, outra));
        recusa("assinatura.PRIMARY", () -> assinar(loja));
        recusa("fk_assinatura_loja", () -> assinar(-1));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '"', value = {
        "competencia = '2027-13' | ck_cobranca_competencia",
        "competencia = '2027-00' | ck_cobranca_competencia",
        "competencia = '2027-1' | ck_cobranca_competencia",
        "competencia = '1999-12' | ck_cobranca_competencia",
        "competencia = '2027-1\\n' | ck_cobranca_competencia",
        "valor_centavos = 99 | ck_cobranca_valor",
        "valor_centavos = 1000001 | ck_cobranca_valor",
        "status = 'PAGA' | ck_cobranca_paga",
        "status = 'PAGA', forma = 'MANUAL', recebido_centavos = 9900 | ck_cobranca_paga",
        "status = 'PAGA', pago_em = '2027-02-01', recebido_centavos = 9900 | ck_cobranca_paga",
        "status = 'PAGA', pago_em = '2027-02-01', forma = 'MANUAL' | ck_cobranca_paga",
        "pago_em = '2027-02-01' | ck_cobranca_paga",
        "forma = 'MANUAL' | ck_cobranca_paga",
        "status = 'FALHOU', pago_em = '2027-02-01' | ck_cobranca_paga"
    })
    void recusaCobrancaInvalida(String mudanca, String restricao) {
        long loja = novaAssinatura();
        cobrar(loja, "2027-02");

        recusa(restricao, () -> mudar("cobranca", mudanca, loja));
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '"', value = {
        "valor_centavos = 100, competencia = '2027-12'",
        "valor_centavos = 1000000, competencia = '2027-01'",
        "status = 'PAGA', pago_em = '2027-02-01', forma = 'MANUAL', recebido_centavos = 9900",
        "mp_pagamento_id = 'p', recebido_centavos = 5000, alerta = 'VALOR_DIFERENTE'"
    })
    void aceitaCobrancaValida(String mudanca) {
        long loja = novaAssinatura();
        cobrar(loja, "2027-02");

        assertThatCode(() -> mudar("cobranca", mudanca, loja)).doesNotThrowAnyException();
    }

    /** Como nas cores: o MySQL descarta a quebra que passa do CHAR(7) antes do CHECK, e ela nunca é gravada. */
    @Test
    void competenciaNaoGuardaQuebraDeLinhaNoFim() {
        long loja = novaAssinatura();
        cobrar(loja, "2027-02\n");

        assertThat(jdbc.queryForObject("SELECT competencia FROM cobranca WHERE loja_id = ?", String.class, loja))
                .isEqualTo("2027-02");
        recusa("uk_cobranca_competencia", () -> cobrar(loja, "2027-02"));
    }

    @Test
    void cobrancaEUnicaPorMesEPorPagamento() {
        long loja = novaAssinatura();
        long outra = novaAssinatura();
        cobrar(loja, "2027-02");
        cobrar(outra, "2027-02");
        mudar("cobranca", "mp_pagamento_id = 'igual'", loja);

        recusa("uk_cobranca_competencia", () -> cobrar(loja, "2027-02"));
        recusa("uk_cobranca_mp", () -> mudar("cobranca", "mp_pagamento_id = 'igual'", outra));
        recusa("fk_cobranca_assinatura", () -> cobrar(novaLoja(), "2027-02"));
    }

    @Test
    void precoDoPlanoVaiDeUmADezMilReais() {
        String sql = "UPDATE plano SET preco_centavos = ? WHERE codigo = 'BASICO'";

        assertThatCode(() -> jdbc.update(sql, 100)).doesNotThrowAnyException();
        assertThatCode(() -> jdbc.update(sql, 1_000_000)).doesNotThrowAnyException();
        recusa("ck_plano_preco", () -> jdbc.update(sql, 99));
        recusa("ck_plano_preco", () -> jdbc.update(sql, 1_000_001));
    }

    @Test
    void avisoDoMercadoPagoEntraUmaVezSo() {
        String sql = "INSERT INTO notificacao_mp (mp_evento, tipo, recurso, recebida_em, proxima_em) "
                + "VALUES (?, 'payment', '1', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))";
        jdbc.update(sql, "evento-a");

        recusa("uk_notificacao_evento", () -> jdbc.update(sql, "evento-a"));
        assertThatCode(() -> jdbc.update(sql, "evento-A")).doesNotThrowAnyException();
    }

    @Test
    void emailTemChaveUnicaEDestinoEnquantoNaoTermina() {
        long loja = novaLoja();
        novoEmail(loja, "chave-a", "dono@exemplo.com");

        recusa("uk_aviso_chave", () -> novoEmail(loja, "chave-a", "dono@exemplo.com"));
        recusa("ck_aviso_destino", () -> novoEmail(loja, "chave-b", null));
        recusa("ck_aviso_destino", () -> mudar("aviso_email", "status = 'ENVIANDO', destino = NULL", loja));
        recusa("fk_aviso_loja", () -> novoEmail(-1, "chave-c", "dono@exemplo.com"));
        recusa("fk_aviso_pedido", () -> mudar("aviso_email", "pedido_id = -1", loja));
        assertThatCode(() -> mudar("aviso_email", "status = 'ENVIADO', destino = NULL, dados = NULL", loja))
                .doesNotThrowAnyException();
    }

    @Test
    void travaFicaComUmSoAteSoltarOuVencer() throws Exception {
        String a = UUID.randomUUID().toString();
        String b = UUID.randomUUID().toString();
        try (Connection primeira = antigo.getConnection(); Connection segunda = antigo.getConnection()) {
            var conexaoA = new JdbcTemplate(new SingleConnectionDataSource(primeira, true));
            var conexaoB = new JdbcTemplate(new SingleConnectionDataSource(segunda, true));
            primeira.setAutoCommit(false);

            assertThat(conexaoA.update(PEGAR, a, "2027-01-05 10:05:00", "2027-01-05 10:00:00")).isEqualTo(1);
            var disputa = CompletableFuture.supplyAsync(
                    () -> conexaoB.update(PEGAR, b, "2027-01-05 10:05:00", "2027-01-05 10:00:00"));
            Thread.sleep(300);
            assertThat(disputa).isNotDone();
            primeira.commit();
            primeira.setAutoCommit(true);
            assertThat(disputa.get(20, TimeUnit.SECONDS)).isZero();

            assertThat(conexaoB.update(PEGAR, b, "2027-01-05 10:09:59", "2027-01-05 10:04:59")).isZero();
            assertThat(conexaoB.update(PEGAR, b, "2027-01-05 10:10:00", "2027-01-05 10:05:00")).isEqualTo(1);
            assertThat(conexaoA.update(SOLTAR, "2027-01-05 10:06:00", a)).isZero();
            assertThat(conexaoA.update(PEGAR, a, "2027-01-05 10:11:00", "2027-01-05 10:06:00")).isZero();
            assertThat(conexaoB.update(SOLTAR, "2027-01-05 10:06:00", b)).isEqualTo(1);
            assertThat(conexaoA.update(PEGAR, a, "2027-01-05 10:11:00", "2027-01-05 10:06:00")).isEqualTo(1);
        }
    }

    @Test
    void filasUsamOsIndices() {
        var banco = new JdbcTemplate(antigo);
        String linhas = "WITH RECURSIVE n (i) AS (SELECT 1000 UNION ALL SELECT i + 1 FROM n WHERE i < 1599) ";
        String quando = "'2027-01-01' + INTERVAL i MINUTE";
        banco.update("INSERT INTO loja (id, slug, nome, whatsapp, criada_em) " + linhas
                + "SELECT i, CONCAT('fila', i), 'Fila', '5500900000009', UTC_TIMESTAMP(6) FROM n");
        banco.update("INSERT INTO assinatura (loja_id, plano, preco_centavos, status, proximo_vencimento) " + linhas
                + "SELECT i, 'BASICO', 9900, IF(i % 50 = 0, 'ATRASADA', 'EM_DIA'), '2027-02-04' FROM n");
        banco.update("INSERT INTO cobranca (loja_id, competencia, valor_centavos, vencimento, status, criada_em) "
                + linhas + "SELECT i, '2027-02', 9900, '2027-02-04', IF(i % 50 = 0, 'ABERTA', 'CANCELADA'), "
                + "UTC_TIMESTAMP(6) FROM n");
        banco.update("INSERT INTO notificacao_mp (mp_evento, tipo, recurso, recebida_em, processada_em, "
                + "proxima_em) " + linhas + "SELECT i, 'payment', i, " + quando + ", IF(i % 50 = 0, NULL, " + quando
                + "), " + quando + " FROM n");
        banco.update("INSERT INTO aviso_email (loja_id, tipo, chave, destino, status, proxima_em, vence_em, "
                + "criado_em) " + linhas + "SELECT i, 'T', i, 'a@exemplo.com', IF(i % 50 = 0, 'PENDENTE', 'ENVIADO'), "
                + quando + ", '2027-03-01', " + quando + " FROM n");
        banco.queryForList("ANALYZE TABLE assinatura, cobranca, notificacao_mp, aviso_email");

        Map.of("assinatura WHERE status = 'ATRASADA' AND proximo_vencimento <= '2027-02-04'",
                        "ix_assinatura_vencimento",
                        "cobranca WHERE status = 'ABERTA' AND vencimento <= '2027-02-04'", "ix_cobranca_status",
                        "notificacao_mp WHERE processada_em IS NULL AND proxima_em <= '2027-02-01' "
                                + "ORDER BY proxima_em LIMIT 20", "ix_notificacao_fila",
                        "aviso_email WHERE status = 'PENDENTE' AND proxima_em <= '2027-02-01' "
                                + "ORDER BY proxima_em LIMIT 20", "ix_aviso_fila")
                .forEach((consulta, indice) -> assertThat(banco.queryForMap("EXPLAIN SELECT * FROM " + consulta))
                        .as(consulta).containsEntry("key", indice));
    }

    private static Map<String, List<Map<String, Object>>> conteudo(JdbcTemplate banco, List<String> tabelas) {
        Map<String, List<Map<String, Object>>> linhas = new LinkedHashMap<>();
        tabelas.forEach(tabela -> linhas.put(tabela, banco.queryForList("SELECT * FROM `" + tabela + "` ORDER BY 1")));
        return linhas;
    }

    private void mudar(String tabela, String mudanca, long loja) {
        jdbc.update("UPDATE " + tabela + " SET " + mudanca + " WHERE loja_id = ?", loja);
    }

    private long novaLoja() {
        jdbc.update("INSERT INTO loja (slug, nome, whatsapp, criada_em) "
                + "VALUES (?, 'Loja de teste', '5500900000009', UTC_TIMESTAMP(6))",
                "t" + UUID.randomUUID().toString().replace("-", ""));
        return jdbc.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
    }

    private long novaAssinatura() {
        long loja = novaLoja();
        assinar(loja);
        return loja;
    }

    private void assinar(long loja) {
        jdbc.update("INSERT INTO assinatura (loja_id, plano, preco_centavos, status, cortesia_ate, proximo_vencimento) "
                + "VALUES (?, 'BASICO', 9900, 'CORTESIA', '2027-02-03', '2027-02-04')", loja);
    }

    private void cobrar(long loja, String competencia) {
        jdbc.update("INSERT INTO cobranca (loja_id, competencia, valor_centavos, vencimento, criada_em) "
                + "VALUES (?, ?, 9900, '2027-02-04', UTC_TIMESTAMP(6))", loja, competencia);
    }

    private void novoEmail(long loja, String chave, String destino) {
        jdbc.update("INSERT INTO aviso_email (loja_id, tipo, chave, destino, dados, proxima_em, vence_em, criado_em) "
                + "VALUES (?, 'MENSALIDADE_3_DIAS', ?, ?, '{\"valor\": \"99,00\"}', UTC_TIMESTAMP(6), "
                + "UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))", loja, chave, destino);
    }
}
