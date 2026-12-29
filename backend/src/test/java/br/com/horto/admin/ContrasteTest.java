package br.com.horto.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import br.com.horto.comum.erro.ErroApi;
import br.com.horto.endereco.Cores;
import org.junit.jupiter.api.Test;

class ContrasteTest {

    @Test
    void usaAFormulaDaWcag() {
        assertThat(Contraste.entre("#000000", "#ffffff")).isEqualTo(21);
        assertThat(Contraste.entre("#777777", "#ffffff")).isCloseTo(4.478, within(0.001));
        assertThat(Contraste.entre("#123456", "#123456")).isEqualTo(1);
    }

    @Test
    void apontaCadaCorIlegivel() {
        assertThatThrownBy(() -> Contraste.exigir(cores("#ffffff", "#ffffff", "#ffffff", "#ffffff", "#ffffff")))
                .isInstanceOfSatisfying(ErroApi.class, e -> assertThat(e.campos())
                        .containsOnlyKeys("cores.texto", "cores.botao", "cores.preco"));
        // Botão escuro com texto escuro passa, porque o papel claro serve de texto.
        assertThatCode(() -> Contraste.exigir(cores("#ffffff", "#ffffff", "#222222", "#000000", "#111111")))
                .doesNotThrowAnyException();
    }

    private static Cores cores(String fundo, String papel, String botao, String preco, String texto) {
        return new Cores(fundo, papel, "#eeeeee", botao, preco, texto, "#cccccc");
    }
}
