package br.com.horto.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import br.com.horto.comum.erro.ErroApi;
import br.com.horto.endereco.Cores;
import br.com.horto.endereco.Modelo;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class ContrasteTest {

    @Test
    void usaAFormulaDaWcag() {
        assertThat(Contraste.entre("#000000", "#ffffff")).isEqualTo(21);
        assertThat(Contraste.entre("#777777", "#ffffff")).isCloseTo(4.478, within(0.001));
        assertThat(Contraste.entre("#123456", "#123456")).isEqualTo(1);
    }

    @Test
    void apontaCadaCorIlegivel() {
        String branco = "#ffffff";
        assertThat(erros(new Cores(branco, branco, branco, branco, branco, branco, branco, branco)))
                .containsOnlyKeys("cores.texto", "cores.faixa", "cores.botao", "cores.abertura", "cores.preco")
                .containsValue("Esta cor deixa o texto difícil de ler.");
        // Legível sobre o fundo e ilegível sobre o papel também marca o texto.
        assertThat(erros(new Cores("#000000", branco, branco, "#000000", "#000000", "#eeeeee", branco, "#000000")))
                .containsOnlyKeys("cores.texto");
        // O botão escuro passa, porque o papel claro serve de texto.
        assertThat(erros(new Cores(branco, branco, "#eeeeee", "#222222", "#000000", "#111111", "#cccccc", "#000000")))
                .isEmpty();
    }

    @Test
    void oMinimoE4eMeio() {
        // #777777 dá 4,478 sobre branco e #767676 dá 4,542.
        assertThat(erros(comPreco("#777777"))).containsOnlyKeys("cores.preco");
        assertThat(erros(comPreco("#767676"))).isEmpty();
    }

    @Test
    void textoSobreEscolheOMaisLegivelENoEmpateSegueAOrdem() {
        Cores cores = new Cores("#ffffff", "#ffffff", "#eeeeee", "#222222", "#000000", "#111111", "#cccccc", "#000000");
        assertThat(Contraste.textoSobre("#222222", cores)).isEqualTo("#ffffff");
        assertThat(Contraste.textoSobre("#eeeeee", cores)).isEqualTo("#000000");
        Cores iguais = new Cores("#ffffff", "#111111", "#eeeeee", "#eeeeee", "#111111", "#111111", "#cccccc", "#111111");
        assertThat(Contraste.textoSobre("#eeeeee", iguais)).isSameAs(iguais.texto());
    }

    /** As cores iniciais dos seis estilos, que estão no arquivo de demonstração, precisam ser salváveis. */
    @Test
    void asCoresDosSeisEstilosPassam() throws Exception {
        JsonMapper json = new JsonMapper();
        JsonNode hortos = json.readTree(getClass().getResourceAsStream("/db/demo/hortos.json")).get("hortos");
        assertThat(hortos).hasSize(Modelo.values().length);
        for (JsonNode horto : hortos) {
            assertThat(erros(json.treeToValue(horto.at("/visual/cores"), Cores.class)))
                    .as(horto.at("/slug").asString()).isEmpty();
        }
    }

    private static Cores comPreco(String preco) {
        return new Cores("#ffffff", "#ffffff", "#eeeeee", "#222222", preco, "#111111", "#cccccc", "#000000");
    }

    private static Map<String, String> erros(Cores cores) {
        try {
            Contraste.exigir(cores);
            return Map.of();
        } catch (ErroApi e) {
            return e.campos();
        }
    }
}
