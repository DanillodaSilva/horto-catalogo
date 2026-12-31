package br.com.horto.banco;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.horto.BaseIntegracao;
import java.util.List;
import java.util.UUID;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.annotation.Transactional;

/** Confere as restrições do banco sem passar pelos serviços. Cada teste desfaz o que gravou. */
@Transactional
class MigrationsTest extends BaseIntegracao {

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private Environment ambiente;

    private long lojaA;
    private long lojaB;

    @BeforeEach
    void criarLojas() {
        lojaA = novaLoja(slugLivre());
        lojaB = novaLoja(slugLivre());
    }

    @Test
    void aplicaAsMigrationsDoZero() {
        assertThat(jdbc.queryForList(
                        "SELECT version FROM flyway_schema_history WHERE success = 1 AND version IS NOT NULL",
                        String.class))
                .contains("1", "2", "3", "4", "5", "6", "7", "8");
        assertThat(jdbc.queryForList(
                        "SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE()",
                        String.class))
                .contains("loja", "midia", "loja_visual", "usuario", "loja_dominio", "produto", "pedido",
                        "pedido_item", "clube", "clube_tamanho", "plano", "assinatura", "cobranca", "notificacao_mp",
                        "aviso_email", "trava_tarefa", "SPRING_SESSION", "SPRING_SESSION_ATTRIBUTES");
    }

    @Test
    void lojaNovaRecebeOsValoresPadrao() {
        var loja = jdbc.queryForMap(
                "SELECT status, CAST(dias_semana AS CHAR) AS dias, antecedencia_dias, "
                        + "CAST(hora_limite AS CHAR) AS hora, proximo_pedido, cidade FROM loja WHERE id = ?",
                lojaA);

        assertThat(loja.get("status")).isEqualTo("ATIVA");
        assertThat(loja.get("dias")).isEqualTo("SEG,TER,QUA,QUI,SEX,SAB");
        assertThat(((Number) loja.get("antecedencia_dias")).intValue()).isEqualTo(1);
        assertThat(loja.get("hora")).isEqualTo("14:00:00");
        assertThat(((Number) loja.get("proximo_pedido")).intValue()).isEqualTo(1);
        assertThat(loja.get("cidade")).isNull();
    }

    @ParameterizedTest
    @ValueSource(strings = {"ab", "Horto", "horto-vale", "horto do vale", "hórto", "horto\n"})
    void recusaSlugInvalido(String slug) {
        assertThatThrownBy(() -> novaLoja(slug)).isInstanceOf(DataAccessException.class);
    }

    @Test
    void recusaSlugRepetido() {
        String slug = slugLivre();
        novaLoja(slug);

        recusa("uk_loja_slug", () -> novaLoja(slug));
    }

    @ParameterizedTest
    @CsvSource({
        "dias_semana, '', ck_loja_dias",
        "whatsapp, 00900000001, ck_loja_whatsapp",
        "antecedencia_dias, 31, ck_loja_antecedencia",
        "antecedencia_dias, -1, ck_loja_antecedencia",
        "proximo_pedido, 0, ck_loja_proximo"
    })
    void recusaDadoInvalidoDaLoja(String coluna, String valor, String restricao) {
        recusa(restricao, () -> jdbc.update("UPDATE loja SET " + coluna + " = ? WHERE id = ?", valor, lojaA));
    }

    @Test
    void recusaLojaSemRetiradaESemEntrega() {
        recusa("ck_loja_modalidade", () -> jdbc.update(
                "UPDATE loja SET faz_retirada = FALSE, faz_entrega = FALSE WHERE id = ?", lojaA));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "cor_fundo", "cor_papel", "cor_faixa", "cor_botao", "cor_preco", "cor_texto", "cor_contorno",
        "cor_abertura"
    })
    void recusaCorInvalidaEmCadaColuna(String coluna) {
        novoVisual(lojaA);

        for (String cor : new String[] {"#FAF5E6", "faf5e6", "#faf5g6", "#fff", "#faf5e\n"}) {
            recusa("ck_visual_cores", () -> jdbc.update(
                    "UPDATE loja_visual SET " + coluna + " = ? WHERE loja_id = ?", cor, lojaA));
        }
    }

    /** O MySQL descarta o espaço em branco que sobra do CHAR(7) antes do CHECK: a quebra nunca é gravada. */
    @Test
    void corNaoGuardaQuebraDeLinhaNoFim() {
        novoVisual(lojaA);

        jdbc.update("UPDATE loja_visual SET cor_abertura = ? WHERE loja_id = ?", "#112233\n", lojaA);

        assertThat(jdbc.queryForObject(
                        "SELECT cor_abertura FROM loja_visual WHERE loja_id = ?", String.class, lojaA))
                .isEqualTo("#112233");
    }

    @Test
    void recusaCantosForaDaFaixa() {
        novoVisual(lojaA);

        recusa("ck_visual_cantos",
                () -> jdbc.update("UPDATE loja_visual SET cantos = 27 WHERE loja_id = ?", lojaA));
    }

    @Test
    void recusaFotoDeOutraLoja() {
        String daA = novaMidia(lojaA, idMidia());
        String daB = novaMidia(lojaB, idMidia());
        novoVisual(lojaA);

        assertThatCode(() -> novoProduto(lojaA, daA)).doesNotThrowAnyException();
        recusa("fk_produto_midia", () -> novoProduto(lojaA, daB));
        recusa("fk_visual_capa",
                () -> jdbc.update("UPDATE loja_visual SET capa_id = ? WHERE loja_id = ?", daB, lojaA));
        recusa("fk_visual_logo",
                () -> jdbc.update("UPDATE loja_visual SET logo_id = ? WHERE loja_id = ?", daB, lojaA));
    }

    @Test
    void recusaApagarFotoEmUso() {
        String foto = novaMidia(lojaA, idMidia());
        novoProduto(lojaA, foto);

        recusa("fk_produto_midia", () -> jdbc.update("DELETE FROM midia WHERE id = ?", foto));
    }

    @Test
    void idDaFotoDiferenciaMaiusculas() {
        String minusculo = idMidia();
        novaMidia(lojaA, minusculo);

        assertThatCode(() -> novaMidia(lojaA, minusculo.toUpperCase())).doesNotThrowAnyException();
        assertThat(jdbc.queryForList("SELECT id FROM midia WHERE id = ?", String.class, minusculo))
                .containsExactly(minusculo);
        recusa("midia.PRIMARY", () -> novaMidia(lojaA, minusculo));
    }

    @Test
    void papelPrecisaCombinarComALoja() {
        recusa("ck_usuario_papel", () -> novoUsuario("ADMIN", lojaA, "a@exemplo.com"));
        recusa("ck_usuario_papel", () -> novoUsuario("LOJA", null, "b@exemplo.com"));
        assertThatCode(() -> novoUsuario("LOJA", lojaA, "c@exemplo.com")).doesNotThrowAnyException();
    }

    @Test
    void recusaEmailRepetidoESegundoUsuarioDaLoja() {
        novoUsuario("LOJA", lojaA, "dono@exemplo.com");

        recusa("uk_usuario_email", () -> novoUsuario("LOJA", lojaB, "DONO@exemplo.com"));
        recusa("uk_usuario_loja", () -> novoUsuario("LOJA", lojaA, "outro@exemplo.com"));
    }

    @Test
    void recusaDominioRepetido() {
        String sql = "INSERT INTO loja_dominio (loja_id, dominio) VALUES (?, ?)";
        jdbc.update(sql, lojaA, "repetido.test");

        recusa("uk_loja_dominio", () -> jdbc.update(sql, lojaB, "repetido.test"));
    }

    @ParameterizedTest
    @ValueSource(longs = {0, -1, 1_000_000})
    void recusaPrecoForaDaFaixa(long preco) {
        long produto = novoProduto(lojaA, null);

        recusa("ck_produto_preco",
                () -> jdbc.update("UPDATE produto SET preco_centavos = ? WHERE id = ?", preco, produto));
    }

    @Test
    void numeroEChaveDoPedidoSaoUnicosPorLoja() {
        String chave = UUID.randomUUID().toString();
        novoPedido(lojaA, 1, chave);

        recusa("uk_pedido_numero", () -> novoPedido(lojaA, 1, UUID.randomUUID().toString()));
        recusa("uk_pedido_chave", () -> novoPedido(lojaA, 2, chave));
        assertThatCode(() -> novoPedido(lojaB, 1, chave)).doesNotThrowAnyException();
    }

    @Test
    void itemDoPedidoConfereQuantidadeEOrdemEProtegeOProduto() {
        long produto = novoProduto(lojaA, null);
        long pedido = novoPedido(lojaA, 1, UUID.randomUUID().toString());
        novoItem(pedido, 1, produto, 20);

        recusa("ck_item_quantidade", () -> novoItem(pedido, 2, produto, 0));
        recusa("ck_item_quantidade", () -> novoItem(pedido, 2, produto, 21));
        recusa("uk_item_ordem", () -> novoItem(pedido, 1, produto, 1));
        recusa("fk_item_produto", () -> jdbc.update("DELETE FROM produto WHERE id = ?", produto));
    }

    @Test
    void v6PreservaOsDadosDoMvp() {
        var banco = outroBanco(ambiente, "antes_da_v6");
        var mvp = new JdbcTemplate(banco);
        migrar(banco, "5");
        List<String> antigos = List.of("CAPA", "VITRINE", "REVISTA");
        for (int id = 1; id <= antigos.size(); id++) {
            mvp.update("INSERT INTO loja (id, slug, nome, whatsapp, criada_em) "
                    + "VALUES (?, ?, 'Loja de teste', '5500900000009', UTC_TIMESTAMP(6))", id, "loja" + id);
            mvp.update("INSERT INTO loja_visual (loja_id, modelo, cor_fundo, cor_papel, cor_faixa, cor_botao, "
                    + "cor_preco, cor_texto, cor_contorno, frase) VALUES (?, ?, '#faf5e6', '#fffdf6', '#e1ebd3', "
                    + "'#c3d8ae', '#4d693b', ?, '#b58e62', 'Frase')", id, antigos.get(id - 1), "#46372" + id);
        }
        mvp.update("INSERT INTO produto (loja_id, nome, categoria, preco_centavos, criado_em) "
                + "VALUES (1, 'Rosas', 'BUQUES', 18900, UTC_TIMESTAMP(6))");
        mvp.update("INSERT INTO pedido (loja_id, numero, chave, total_centavos, data_desejada, modalidade, "
                + "criado_em, status_em) VALUES (1, 7, UUID(), 18900, '2027-01-12', 'RETIRADA', UTC_TIMESTAMP(6), "
                + "UTC_TIMESTAMP(6))");
        var pedidoAntes = mvp.queryForMap("SELECT * FROM pedido");

        migrar(banco, "6");

        assertThat(mvp.queryForList("SELECT modelo FROM loja_visual ORDER BY loja_id", String.class))
                .containsExactly("PETALA", "CORES", "MATA");
        assertThat(mvp.queryForList("SELECT cor_abertura FROM loja_visual ORDER BY loja_id", String.class))
                .containsExactly("#463721", "#463722", "#463723");
        var pedido = mvp.queryForMap("SELECT * FROM pedido");
        assertThat(pedido).containsAllEntriesOf(pedidoAntes);
        for (String nova : List.of("periodo", "clube_tamanho", "clube_ritmo", "clube_nome", "clube_centavos")) {
            assertThat(pedido.get(nova)).as(nova).isNull();
        }
        assertThat(mvp.queryForObject(
                        "SELECT COUNT(*) FROM produto WHERE ocasioes = '' AND luz = '' AND cor IS NULL", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void v7DeixaOsPedidosAntigosVistosEOsSeguintesNovos() {
        var banco = outroBanco(ambiente, "antes_da_v7");
        var antes = new JdbcTemplate(banco);
        migrar(banco, "6");
        antes.update("INSERT INTO loja (id, slug, nome, whatsapp, criada_em) "
                + "VALUES (1, 'loja1', 'Loja de teste', '5500900000009', UTC_TIMESTAMP(6))");
        String pedido = "INSERT INTO pedido (loja_id, numero, chave, status, total_centavos, data_desejada, "
                + "modalidade, criado_em, status_em) VALUES (1, ?, UUID(), ?, 18900, '2027-01-12', 'RETIRADA', "
                + "'2026-12-30 10:00:00.123456', '2026-12-30 11:00:00')";
        antes.update(pedido, 1, "ENVIADO");
        antes.update(pedido, 2, "VENDIDO");
        var linhasAntes = antes.queryForList("SELECT * FROM pedido ORDER BY id");

        migrar(banco, "7");

        var linhas = antes.queryForList("SELECT * FROM pedido ORDER BY id");
        assertThat(linhas).hasSize(2);
        for (int i = 0; i < linhas.size(); i++) {
            assertThat(linhas.get(i)).containsAllEntriesOf(linhasAntes.get(i));
            assertThat(linhas.get(i).get("visto_em")).isNotNull().isEqualTo(linhas.get(i).get("criado_em"));
        }
        antes.update(pedido, 3, "ENVIADO");
        assertThat(antes.queryForList("SELECT numero FROM pedido WHERE visto_em IS NULL", Integer.class))
                .containsExactly(3);
        assertThat(antes.queryForList("SELECT column_name FROM information_schema.statistics WHERE table_schema = "
                        + "DATABASE() AND index_name = 'ix_pedido_visto' ORDER BY seq_in_index", String.class))
                .containsExactly("loja_id", "visto_em", "id");
    }

    @ParameterizedTest
    @ValueSource(strings = {"desconto_semanal", "desconto_quinzenal"})
    void descontoDoClubeVaiDeZeroATrinta(String coluna) {
        novoClube(lojaA);
        String sql = "UPDATE clube SET " + coluna + " = ? WHERE loja_id = ?";

        assertThatCode(() -> jdbc.update(sql, 30, lojaA)).doesNotThrowAnyException();
        recusa("ck_clube_descontos", () -> jdbc.update(sql, 31, lojaA));
        recusa("ck_clube_descontos", () -> jdbc.update(sql, -1, lojaA));
    }

    @Test
    void tamanhoDoClubeConferePrecoEExigeOClube() {
        novoClube(lojaA);
        String sql = "INSERT INTO clube_tamanho (loja_id, tamanho, nome, preco_centavos) VALUES (?, ?, 'Buquê', ?)";

        assertThatCode(() -> jdbc.update(sql, lojaA, "P", 100)).doesNotThrowAnyException();
        assertThatCode(() -> jdbc.update(sql, lojaA, "G", 200_000)).doesNotThrowAnyException();
        recusa("ck_tamanho_preco", () -> jdbc.update(sql, lojaA, "M", 99));
        recusa("ck_tamanho_preco", () -> jdbc.update(sql, lojaA, "M", 200_001));
        recusa("clube_tamanho.PRIMARY", () -> jdbc.update(sql, lojaA, "P", 500));
        recusa("fk_tamanho_clube", () -> jdbc.update(sql, lojaB, "P", 500));
    }

    @Test
    void assinaturaDoPedidoFicaInteiraOuVazia() {
        long pedido = novoPedido(lojaA, 1, UUID.randomUUID().toString());
        assertThatCode(() -> jdbc.update("UPDATE pedido SET clube_tamanho = 'P', clube_ritmo = 'SEMANAL', "
                + "clube_nome = 'Buquê', clube_centavos = 800000 WHERE id = ?", pedido)).doesNotThrowAnyException();

        for (String falta : List.of("clube_tamanho", "clube_ritmo", "clube_nome", "clube_centavos")) {
            recusa("ck_pedido_clube",
                    () -> jdbc.update("UPDATE pedido SET " + falta + " = NULL WHERE id = ?", pedido));
        }
        for (int centavos : new int[] {99, 800_001}) {
            recusa("ck_pedido_clube",
                    () -> jdbc.update("UPDATE pedido SET clube_centavos = ? WHERE id = ?", centavos, pedido));
        }
    }

    /** Só o administrador do contêiner cria outro banco; no Testcontainers a senha dele é a mesma do usuário. */
    static DriverManagerDataSource outroBanco(Environment ambiente, String nome) {
        String url = ambiente.getProperty("DB_URL");
        String senha = ambiente.getProperty("DB_SENHA");
        new JdbcTemplate(new DriverManagerDataSource(url, "root", senha)).execute("CREATE DATABASE " + nome);
        return new DriverManagerDataSource(url.replaceFirst("/horto(?=\\?|$)", "/" + nome), "root", senha);
    }

    private static void migrar(DriverManagerDataSource banco, String versao) {
        Flyway.configure().dataSource(banco).locations("classpath:db/migration").target(versao).load().migrate();
    }

    static void recusa(String restricao, ThrowingCallable comando) {
        assertThatThrownBy(comando).isInstanceOf(DataAccessException.class).hasMessageContaining(restricao);
    }

    private static String slugLivre() {
        return "t" + UUID.randomUUID().toString().replace("-", "");
    }

    /** 22 caracteres, sempre com letra, para o teste de maiúsculas. */
    private static String idMidia() {
        return "a" + UUID.randomUUID().toString().replace("-", "").substring(0, 21);
    }

    private long novaLoja(String slug) {
        jdbc.update("INSERT INTO loja (slug, nome, whatsapp, criada_em) "
                + "VALUES (?, 'Loja de teste', '5500900000009', UTC_TIMESTAMP(6))", slug);
        return ultimoId();
    }

    private String novaMidia(long loja, String id) {
        jdbc.update("INSERT INTO midia (id, loja_id, tipo, largura, altura, bytes, criada_em) "
                + "VALUES (?, ?, 'PRODUTO', 1200, 900, 1000, UTC_TIMESTAMP(6))", id, loja);
        return id;
    }

    private void novoVisual(long loja) {
        jdbc.update("INSERT INTO loja_visual (loja_id, cor_fundo, cor_papel, cor_faixa, cor_botao, cor_preco, "
                + "cor_texto, cor_contorno, cor_abertura, frase) VALUES (?, '#faf5e6', '#fffdf6', '#e1ebd3', '#c3d8ae', "
                + "'#4d693b', '#463729', '#b58e62', '#463729', 'Frase')", loja);
    }

    private void novoClube(long loja) {
        jdbc.update("INSERT INTO clube (loja_id) VALUES (?)", loja);
    }

    private void novoUsuario(String papel, Long loja, String email) {
        jdbc.update("INSERT INTO usuario (loja_id, papel, email, senha_hash, trocar_senha) "
                + "VALUES (?, ?, ?, 'sem-senha', TRUE)", loja, papel, email);
    }

    private long novoProduto(long loja, String midia) {
        jdbc.update("INSERT INTO produto (loja_id, nome, categoria, preco_centavos, midia_id, criado_em) "
                + "VALUES (?, 'Rosas', 'BUQUES', 18900, ?, UTC_TIMESTAMP(6))", loja, midia);
        return ultimoId();
    }

    private long novoPedido(long loja, int numero, String chave) {
        jdbc.update("INSERT INTO pedido (loja_id, numero, chave, total_centavos, data_desejada, modalidade, "
                + "criado_em, status_em) VALUES (?, ?, ?, 18900, '2027-01-12', 'RETIRADA', UTC_TIMESTAMP(6), "
                + "UTC_TIMESTAMP(6))", loja, numero, chave);
        return ultimoId();
    }

    private void novoItem(long pedido, int ordem, long produto, int quantidade) {
        jdbc.update("INSERT INTO pedido_item (pedido_id, ordem, produto_id, nome, preco_centavos, quantidade) "
                + "VALUES (?, ?, ?, 'Rosas', 18900, ?)", pedido, ordem, produto, quantidade);
    }

    /** Vale para a mesma conexão, garantida pela transação do teste. */
    private long ultimoId() {
        return jdbc.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
    }
}
